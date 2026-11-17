// Opt-in hosted test. Uses isolated records and a temporary verified test account;
// Admin creation sends no email. Credentials remain in process memory.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { loadEnvFile } from 'node:process';
import { createClient } from '@supabase/supabase-js';
loadEnvFile('.env.local');
const url=process.env.EXPO_PUBLIC_SUPABASE_URL,key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert(url && key && process.env.SUPABASE_ACCESS_TOKEN && process.env.PAWLINK_TEST_SERVICE_KEY);
const ref=new URL(url).hostname.split('.')[0];
const clients=[];const actors=[];
const ids=Object.fromEntries(['shelter','animal','listing','completedAnimal','completedListing','guestApp','targetApp','completedApp'].map(k=>[k,randomUUID()]));
const client=()=>{const c=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});clients.push(c);return c;};
const admin=createClient(url,process.env.PAWLINK_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function sql(query){const r=await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`,{method:'POST',headers:{Authorization:`Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({query}),signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(`Fixture SQL failed: ${r.status} ${await r.text()}`);return r.json();}
async function rpc(c,name,args={}){const r=await c.rpc(name,args);if(r.error)throw new Error(`${name}: ${r.error.message}`);return r.data;}
async function call(targetToken,guestToken){const r=await fetch(`${url}/functions/v1/merge-guest-account`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${targetToken}`,'Content-Type':'application/json'},body:JSON.stringify({guest_access_token:guestToken}),signal:AbortSignal.timeout(30000)});return {status:r.status,body:await r.json()};}
try{
  const guest=client(),target=client();
  const anonymous=await guest.auth.signInAnonymously();assert.ifError(anonymous.error);actors.push(anonymous.data.user.id);
  const email=`pawlink-merge-${randomUUID()}@example.invalid`,password=`Temporary-${randomUUID()}!`;
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true});assert.ifError(created.error);actors.push(created.data.user.id);
  const signed=await target.auth.signInWithPassword({email,password});assert.ifError(signed.error);
  const [g,t]=actors;
  for(const [c,name] of [[guest,'Guest merge verification'],[target,'Existing account verification']])await rpc(c,'save_my_adopter_profile',{p_data:{full_name:name,age:25,city:'Verification city',contact:'09000000000',species:['cat'],pet_ages:['adult'],pet_sizes:['small'],home:{},onboarding_step:4,consent_version:'2026-11-v1'},p_complete:true});
  await sql(`begin;
    insert into public.organizations(id,name) values('${ids.shelter}','Private account merge verification');
    insert into public.animals(id,organization_id,name,status) values('${ids.animal}','${ids.shelter}','Private reserved pet','on_hold'),('${ids.completedAnimal}','${ids.shelter}','Private adopted pet','adopted');
    insert into public.pet_listings(id,animal_id,name,species,breed,age_group,age_label,size,sex,description,care_requirements,status)
      values('${ids.listing}','${ids.animal}','Private reserved pet','cat','Mix','adult','3 years','small','unknown','A private fixture never published in the catalog.','Daily care.','draft'),
      ('${ids.completedListing}','${ids.completedAnimal}','Private adopted pet','cat','Mix','adult','4 years','small','unknown','A private fixture never published in the catalog.','Daily care.','archived');
    insert into public.adoption_applications(id,listing_id,animal_id,adopter_id,status,answers,idempotency_key)
      values('${ids.guestApp}','${ids.listing}','${ids.animal}','${g}','approved','{"contact":"09000000000","consent":true}',gen_random_uuid()),
      ('${ids.targetApp}','${ids.listing}','${ids.animal}','${t}','submitted','{"contact":"09000000000","consent":true}',gen_random_uuid()),
      ('${ids.completedApp}','${ids.completedListing}','${ids.completedAnimal}','${g}','placement_completed','{"contact":"09000000000","consent":true}',gen_random_uuid());
    insert into public.saved_pets(user_id,listing_id,public_snapshot) values('${g}','${ids.completedListing}','{"name":"Private adopted pet","availability":"adopted"}');
    insert into public.application_drafts(user_id,listing_id,organization_id,pet_name,answers,idempotency_key)
      values('${g}','${ids.listing}','${ids.shelter}','Private reserved pet','{"home":"Guest answers retained"}',gen_random_uuid()),
      ('${t}','${ids.listing}','${ids.shelter}','Private reserved pet','{"home":"Existing account answers retained"}',gen_random_uuid());
    commit;`);
  const fromGuest=await rpc(guest,'send_shelter_message',{p_payload:{shelter_id:ids.shelter,body:'Message from guest profile'},p_key:randomUUID()});
  const fromTarget=await rpc(target,'send_shelter_message',{p_payload:{shelter_id:ids.shelter,body:'Message from existing account'},p_key:randomUUID()});
  assert((await guest.rpc('merge_guest_account_records',{p_guest:g,p_target:t})).error);
  assert.equal((await call('invalid',anonymous.data.session.access_token)).status,401);
  assert.equal((await call(signed.data.session.access_token,signed.data.session.access_token)).status,403);
  const result=await call(signed.data.session.access_token,anonymous.data.session.access_token);
  assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.target_id,t);
  assert.equal(result.body.applications,2);assert.equal(result.body.duplicates_closed,1);
  const retry=await call(signed.data.session.access_token,anonymous.data.session.access_token);assert.deepEqual(retry,result);
  const apps=await rpc(target,'get_applications');assert.equal(apps.length,3);
  assert.equal(apps.find(a=>a.id===ids.guestApp).status,'approved');assert.equal(apps.find(a=>a.id===ids.targetApp).status,'withdrawn');
  assert.equal((await rpc(target,'get_adoption_journey',{p_application:ids.completedApp})).application.status,'placement_completed');
  assert.equal((await rpc(target,'get_conversation',{p_id:fromGuest.conversation_id})).id,fromTarget.conversation_id);
  const messages=await rpc(target,'get_conversation_messages',{p_id:fromTarget.conversation_id});
  assert(messages.some(m=>m.body==='Message from guest profile'));assert(messages.some(m=>m.body==='Message from existing account'));
  assert.equal((await rpc(target,'get_saved_pets')).length,1);
  assert.equal((await rpc(target,'get_my_account_merges'))[0].guest_drafts.length,2);
  assert.equal((await rpc(guest,'get_applications')).length,0);
  assert((await guest.rpc('get_conversation',{p_id:fromGuest.conversation_id})).error);
  assert((await guest.rpc('save_my_adopter_profile',{p_data:{full_name:'Do not recreate'},p_complete:false})).error);
  assert((await guest.rpc('send_shelter_message',{p_payload:{shelter_id:ids.shelter,body:'Must not send'},p_key:randomUUID()})).error);
  console.log('PASS: dual-session proof, direct-call denial, idempotent retry, merged conversations, preserved reservation/completed adoption, archived drafts, saved pets, and retired guest denial.');
}finally{
  await Promise.all(clients.map(c=>c.removeAllChannels()));
  if(actors.length){const users=actors.map(id=>`'${id}'`).join(',');await sql(`begin;
    delete from private.notification_outbox where notification_id in(select id from public.notifications where user_id in(${users}));
    delete from public.notifications where user_id in(${users});
    delete from private.conversation_aliases where conversation_id in(select id from public.conversations where organization_id='${ids.shelter}');
    delete from private.account_merges where guest_id in(${users}) or target_id in(${users});
    delete from public.conversation_reports where conversation_id in(select id from public.conversations where organization_id='${ids.shelter}');
    delete from public.conversation_reads where conversation_id in(select id from public.conversations where organization_id='${ids.shelter}');
    delete from public.messages where conversation_id in(select id from public.conversations where organization_id='${ids.shelter}');
    delete from public.conversations where organization_id='${ids.shelter}';
    delete from public.adoption_follow_ups where organization_id='${ids.shelter}';
    delete from public.adoption_appointments where organization_id='${ids.shelter}';
    delete from public.handover_acknowledgments where organization_id='${ids.shelter}';
    delete from public.application_drafts where user_id in(${users});delete from public.saved_pets where user_id in(${users});
    delete from public.audit_events where actor_id in(${users}) or entity_id in('${ids.guestApp}','${ids.targetApp}','${ids.completedApp}');
    delete from public.status_history where entity_id in('${ids.guestApp}','${ids.targetApp}','${ids.completedApp}');
    delete from public.adoption_applications where adopter_id in(${users});
    delete from public.pet_listings where id in('${ids.listing}','${ids.completedListing}');
    delete from public.animals where id in('${ids.animal}','${ids.completedAnimal}');
    delete from public.memberships where user_id in(${users});
    delete from auth.users where id='${actors[0]}';${actors[1]?`delete from auth.users where id='${actors[1]}';`:''}
    delete from public.organizations where id='${ids.shelter}';commit;`);
    console.log('Temporary merge fixtures and Auth users removed.');}
}
