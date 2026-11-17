// Hosted end-to-end checks with isolated shelters and anonymous test sessions.
// Does not publish pets, send email, or touch an existing shelter inbox.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { loadEnvFile } from 'node:process';
import { createClient } from '@supabase/supabase-js';
loadEnvFile('.env.local');
const url=process.env.EXPO_PUBLIC_SUPABASE_URL,key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert(url&&key&&process.env.SUPABASE_ACCESS_TOKEN);
const ref=new URL(url).hostname.split('.')[0],shelter=randomUUID(),foreignShelter=randomUUID();
const actors=[],clients=[];
async function sql(query){const r=await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`,{method:'POST',headers:{Authorization:`Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({query}),signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(`Fixture SQL: ${r.status} ${await r.text()}`);return r.json();}
async function rpc(c,name,args={}){const r=await c.rpc(name,args);if(r.error)throw new Error(`${name}: ${r.error.message}`);return r.data;}
async function actor(name){const c=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});clients.push(c);const result=await c.auth.signInAnonymously();assert.ifError(result.error);actors.push(result.data.user.id);await rpc(c,'save_my_adopter_profile',{p_data:{full_name:name,age:25,city:'Verification city',contact:'09000000000',species:[],pet_ages:[],pet_sizes:[],home:{},onboarding_step:4,consent_version:'2026-11-v1'},p_complete:true});return {c,id:result.data.user.id,session:result.data.session};}
try{
  const reporter=await actor('Rescue verification reporter'),staff=await actor('Rescue verification staff'),other=await actor('Other shelter staff'),volunteer=await actor('Volunteer verification applicant');
  await sql(`begin;insert into public.organizations(id,name) values('${shelter}','Private rescue verification'),('${foreignShelter}','Other private rescue verification');
    insert into public.memberships(user_id,organization_id,role) values('${staff.id}','${shelter}','admin'),('${other.id}','${foreignShelter}','staff');commit;`);
  const details={availability:'Saturday afternoons',experience:'Animal care experience and willing to complete safety training.',contact:'09000000000',consent:true};
  const request={p_reason:'I would like to help care for rescued animals.',p_shelter:shelter,p_details:details,p_key:randomUUID()};
  const requestId=await rpc(volunteer.c,'request_volunteer_access',request);
  assert.equal(await rpc(volunteer.c,'request_volunteer_access',request),requestId);
  assert((await other.c.rpc('decide_role_request',{p_id:requestId,p_approve:true,p_reason:'Must not approve another shelter request.'})).error);
  assert.deepEqual(await rpc(staff.c,'get_shelter_volunteers',{p_shelter:shelter}),[]);
  await rpc(staff.c,'decide_role_request',{p_id:requestId,p_approve:true,p_reason:'Reviewed availability, experience, contact, and consent.'});
  assert((await rpc(staff.c,'get_shelter_volunteers',{p_shelter:shelter})).some(v=>v.id===volunteer.id));
  const payload={organization_id:shelter,reporter_name:'Rescue verification reporter',reporter_contact:'09000000000',description:'An injured dog is resting beside a quiet street.',location_details:'Private location, near the blue gate',urgency:'normal',consent:true,idempotency_key:randomUUID()};
  async function submit(){const r=await fetch(`${url}/functions/v1/submit-rescue-report`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${reporter.session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(30000)});const body=await r.json();assert.equal(r.status,201,JSON.stringify(body));return body.id;}
  const report=await submit();assert.equal(await submit(),report);
  assert.equal((await reporter.c.from('rescue_reports').select('*').eq('id',report)).data[0].organization_id,shelter);
  assert.equal((await other.c.from('rescue_reports').select('*').eq('id',report)).data.length,0);
  assert((await other.c.rpc('triage_rescue_report',{p_id:report,p_reason:'Must not triage another shelter report.'})).error);
  await rpc(staff.c,'triage_rescue_report',{p_id:report,p_reason:'Acknowledged and reviewed the reported condition.'});
  const assignment=await rpc(staff.c,'assign_rescue_report',{p_id:report,p_volunteer_id:volunteer.id,p_safety_instructions:'Keep a safe distance; call shelter staff before approaching the animal.'});
  assert.deepEqual(await rpc(volunteer.c,'get_assignment_location',{p_id:assignment}),[]);
  assert.equal((await volunteer.c.from('rescue_reports').select('*').eq('id',report)).data.length,0);
  await rpc(volunteer.c,'accept_assignment',{p_id:assignment,p_reason:'I can safely attend with shelter guidance.'});
  assert.equal((await rpc(volunteer.c,'get_assignment_location',{p_id:assignment}))[0].location_details,payload.location_details);
  await rpc(volunteer.c,'record_assignment_progress',{p_id:assignment,p_reason:'At the location, awaiting shelter guidance.'});
  await rpc(volunteer.c,'complete_assignment',{p_id:assignment,p_reason:'Animal safely transferred to the shelter team.'});
  assert.equal((await reporter.c.from('rescue_reports').select('status').eq('id',report)).data[0].status,'resolved');
  assert.deepEqual(await rpc(volunteer.c,'get_assignment_location',{p_id:assignment}),[]);
  const notices=(await reporter.c.from('notifications').select('*')).data.filter(n=>n.title==='Rescue report update');
  assert(notices.length>=2);assert(notices.every(n=>n.organization_id===shelter&&n.target_type==='rescue'&&n.target_id===report));
  await sql(`delete from public.memberships where user_id='${volunteer.id}' and organization_id='${shelter}';`);
  assert.equal((await volunteer.c.from('rescue_assignments').select('*').eq('id',assignment)).data.length,0);
  console.log('PASS: selected-shelter Edge ingress/retry, guest volunteer answers/approval, foreign staff denial, offer privacy, accepted location/progress/completion, reporter notifications, and revocation.');
}finally{
  await Promise.all(clients.map(c=>c.removeAllChannels()));
  if(actors.length){const users=actors.map(id=>`'${id}'`).join(',');await sql(`begin;
    delete from private.notification_outbox where notification_id in(select id from public.notifications where user_id in(${users}));
    delete from public.notifications where user_id in(${users});
    delete from public.status_history where entity_id in(select id from public.rescue_assignments where volunteer_id in(${users})) or entity_id in(select id from public.rescue_reports where reporter_id in(${users}));
    delete from public.audit_events where actor_id in(${users}) or entity_id in(select id from public.role_requests where user_id in(${users})) or entity_id in(select id from public.rescue_reports where reporter_id in(${users})) or entity_id in(select id from public.rescue_assignments where volunteer_id in(${users}));
    delete from public.rescue_assignments where volunteer_id in(${users});delete from public.rescue_reports where reporter_id in(${users});
    delete from public.role_requests where user_id in(${users});delete from public.memberships where user_id in(${users});
    delete from auth.users where id in(${users});delete from public.organizations where id in('${shelter}','${foreignShelter}');commit;`);
    console.log('Temporary rescue fixtures and Auth users removed.');}
}
