// Hosted end-to-end checks with isolated shelters and anonymous test sessions.
// Does not publish pets, send email, or touch an existing shelter inbox.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { loadEnvFile } from 'node:process';
import { createClient } from '@supabase/supabase-js';
import { deflateSync } from 'node:zlib';
loadEnvFile('.env.local');
const url=process.env.EXPO_PUBLIC_SUPABASE_URL,key=process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert(url&&key&&process.env.SUPABASE_ACCESS_TOKEN&&process.env.PAWLINK_TEST_SERVICE_KEY);
const ref=new URL(url).hostname.split('.')[0],shelter=randomUUID(),foreignShelter=randomUUID();
const actors=[],clients=[];
const reportIds=[];
const admin=createClient(url,process.env.PAWLINK_TEST_SERVICE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
// A generated test PNG includes a text metadata marker. The upload must decode
// and re-encode it as a JPEG without copying metadata into the protected file.
function testPng(){
  const crc=bytes=>{let result=0xffffffff;for(const b of bytes){result^=b;for(let i=0;i<8;i++)result=(result>>>1)^((result&1)?0xedb88320:0);}return (result^0xffffffff)>>>0;};
  const chunk=(type,data)=>{const body=Buffer.concat([Buffer.from(type),data]),size=Buffer.alloc(4),checksum=Buffer.alloc(4);size.writeUInt32BE(data.length);checksum.writeUInt32BE(crc(body));return Buffer.concat([size,body,checksum]);};
  const header=Buffer.alloc(13);header.writeUInt32BE(16,0);header.writeUInt32BE(16,4);header[8]=8;header[9]=2;
  const pixels=Buffer.alloc(16*(1+16*3),180);for(let y=0;y<16;y++)pixels[y*49]=0;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('tEXt',Buffer.from('Location\0private-metadata-marker')),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}
async function sql(query){const r=await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`,{method:'POST',headers:{Authorization:`Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,'Content-Type':'application/json'},body:JSON.stringify({query}),signal:AbortSignal.timeout(30000)});if(!r.ok)throw new Error(`Fixture SQL: ${r.status} ${await r.text()}`);return r.json();}
async function rpc(c,name,args={}){const r=await c.rpc(name,args);if(r.error)throw new Error(`${name}: ${r.error.message}`);return r.data;}
async function actor(name){const c=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});clients.push(c);const result=await c.auth.signInAnonymously();assert.ifError(result.error);actors.push(result.data.user.id);await rpc(c,'save_my_adopter_profile',{p_data:{full_name:name,age:25,city:'Verification city',contact:'09000000000',species:[],pet_ages:[],pet_sizes:[],home:{},onboarding_step:4,consent_version:'2026-11-v1'},p_complete:true});return {c,id:result.data.user.id,session:result.data.session};}
try{
  const reporter=await actor('Rescue verification reporter'),staff=await actor('Rescue verification staff'),other=await actor('Other shelter staff'),volunteer=await actor('Volunteer verification applicant');
  await sql(`begin;insert into public.organizations(id,name) values('${shelter}','Private rescue verification'),('${foreignShelter}','Other private rescue verification');
    insert into public.memberships(user_id,organization_id,role) values('${staff.id}','${shelter}','admin'),('${other.id}','${foreignShelter}','staff');commit;`);
  const profileUpdate={p_shelter:shelter,p_version:1,p_data:{opening_hours:'Verification visits by appointment.',adoption_requirements:'Discuss the care plan with this shelter.',adoption_process:'Apply, meet, then arrange handover.'}};
  assert((await other.c.rpc('update_shelter_profile',profileUpdate)).error);
  const publicProfile=await rpc(staff.c,'update_shelter_profile',profileUpdate);assert.equal(publicProfile.profile_version,2);
  assert.equal((await rpc(reporter.c,'get_shelters',{p_id:shelter}))[0].opening_hours,profileUpdate.p_data.opening_hours);
  assert((await staff.c.rpc('update_shelter_profile',profileUpdate)).error);
  const suggestions=await rpc(reporter.c,'get_pet_suggestions');assert(suggestions.length>0);assert(suggestions.length<=6);
  assert(suggestions.every(row=>row.matches.length===0&&row.pet.availability==='in_care'&&!('internal_notes'in row.pet)));
  console.log('PASS: owning-admin shelter edits, stale-edit rejection, safe public details, and own-profile pet suggestions.');
  const details={availability:'Saturday afternoons',experience:'Animal care experience and willing to complete safety training.',contact:'09000000000',consent:true};
  const request={p_reason:'I would like to help care for rescued animals.',p_shelter:shelter,p_details:details,p_key:randomUUID()};
  const requestId=await rpc(volunteer.c,'request_volunteer_access',request);
  assert.equal(await rpc(volunteer.c,'request_volunteer_access',request),requestId);
  assert.equal((await rpc(volunteer.c,'get_my_volunteer_work')).requests[0].id,requestId);
  assert.equal((await rpc(reporter.c,'get_my_volunteer_work')).requests.length,0);
  assert((await reporter.c.rpc('get_volunteer_request',{p_id:requestId})).error);
  assert((await other.c.rpc('decide_role_request',{p_id:requestId,p_approve:true,p_reason:'Must not approve another shelter request.'})).error);
  assert.deepEqual(await rpc(staff.c,'get_shelter_volunteers',{p_shelter:shelter}),[]);
  await rpc(staff.c,'decide_role_request',{p_id:requestId,p_approve:true,p_reason:'Reviewed availability, experience, contact, and consent.'});
  assert.equal((await rpc(volunteer.c,'get_volunteer_request',{p_id:requestId})).has_access,true);
  const decisionNotices=(await volunteer.c.from('notifications').select('*')).data.filter(n=>n.title==='Volunteer request reviewed');
  assert.equal(decisionNotices[0].target_type,'volunteer_request');assert.equal(decisionNotices[0].target_id,requestId);
  assert((await rpc(staff.c,'get_shelter_volunteers',{p_shelter:shelter})).some(v=>v.id===volunteer.id));
  const payload={organization_id:shelter,reporter_name:'Rescue verification reporter',reporter_contact:'09000000000',description:'An injured dog is resting beside a quiet street.',location_details:'Private location, near the blue gate',urgency:'normal',consent:true,idempotency_key:randomUUID()};
  async function submit(){const r=await fetch(`${url}/functions/v1/submit-rescue-report`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${reporter.session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(30000)});const body=await r.json();assert.equal(r.status,201,JSON.stringify(body));return body.id;}
  const report=await submit();assert.equal(await submit(),report);
  reportIds.push(report);
  const uploadKey=randomUUID(),photo=testPng(),uploadPath=`/functions/v1/upload-rescue-media?report=${report}&key=${uploadKey}&alt=Observed%20animal%20condition`;
  async function upload(session){const r=await fetch(`${url}${uploadPath}`,{method:'POST',headers:{apikey:key,Authorization:`Bearer ${session.access_token}`,'Content-Type':'image/png'},body:photo,signal:AbortSignal.timeout(30000)});return {status:r.status,body:await r.json()};}
  assert.equal((await upload(other.session)).status,403);
  const uploaded=await upload(reporter.session);assert.equal(uploaded.status,201,JSON.stringify(uploaded.body));
  const retried=await upload(reporter.session);assert.equal(retried.status,200);assert.equal(retried.body.id,uploaded.body.id);
  const photoPath=uploaded.body.path;
  const reporterPhoto=await reporter.c.storage.from('rescue-evidence').createSignedUrl(photoPath,60);assert.ifError(reporterPhoto.error);
  const imageResponse=await fetch(reporterPhoto.data.signedUrl);assert.equal(imageResponse.status,200);assert(imageResponse.headers.get('content-type').includes('image/jpeg'));
  const imageBytes=Buffer.from(await imageResponse.arrayBuffer());assert.equal(imageBytes[0],255);assert.equal(imageBytes[1],216);assert(!imageBytes.includes(Buffer.from('private-metadata-marker')));
  assert((await other.c.storage.from('rescue-evidence').createSignedUrl(photoPath,60)).error);
  assert((await other.c.rpc('get_rescue_journey',{p_id:report})).error);
  assert.equal((await rpc(reporter.c,'get_rescue_journey',{p_id:report})).photos.length,1);
  assert.equal((await reporter.c.from('rescue_reports').select('*').eq('id',report)).data[0].organization_id,shelter);
  assert.equal((await other.c.from('rescue_reports').select('*').eq('id',report)).data.length,0);
  assert((await other.c.rpc('triage_rescue_report',{p_id:report,p_reason:'Must not triage another shelter report.'})).error);
  await rpc(staff.c,'triage_rescue_report',{p_id:report,p_reason:'Acknowledged and reviewed the reported condition.'});
  const assignment=await rpc(staff.c,'assign_rescue_report',{p_id:report,p_volunteer_id:volunteer.id,p_safety_instructions:'Keep a safe distance; call shelter staff before approaching the animal.'});
  assert.deepEqual(await rpc(volunteer.c,'get_assignment_location',{p_id:assignment}),[]);
  assert.equal((await rpc(volunteer.c,'get_assignment_journey',{p_id:assignment})).location_details,null);
  assert((await volunteer.c.storage.from('rescue-evidence').createSignedUrl(photoPath,60)).error);
  assert.equal((await volunteer.c.from('rescue_reports').select('*').eq('id',report)).data.length,0);
  await rpc(volunteer.c,'accept_assignment',{p_id:assignment,p_reason:'I can safely attend with shelter guidance.'});
  assert.equal((await rpc(volunteer.c,'get_assignment_location',{p_id:assignment}))[0].location_details,payload.location_details);
  assert.equal((await rpc(volunteer.c,'get_assignment_journey',{p_id:assignment})).photos.length,1);
  assert.ifError((await volunteer.c.storage.from('rescue-evidence').createSignedUrl(photoPath,60)).error);
  await rpc(volunteer.c,'record_assignment_progress',{p_id:assignment,p_reason:'At the location, awaiting shelter guidance.'});
  await rpc(volunteer.c,'complete_assignment',{p_id:assignment,p_reason:'Animal safely transferred to the shelter team.'});
  assert.equal((await reporter.c.from('rescue_reports').select('status').eq('id',report)).data[0].status,'resolved');
  assert.deepEqual(await rpc(volunteer.c,'get_assignment_location',{p_id:assignment}),[]);
  assert((await volunteer.c.storage.from('rescue-evidence').createSignedUrl(photoPath,60)).error);
  const intakeData={name:'Private rescued animal',species:'dog',breed:'Mixed breed',age_group:'adult',age_label:'About 3 years',size:'medium',sex:'unknown',description:'An assessed pet whose listing is still a private draft.',care_requirements:'Daily care and veterinary assessment.',temperament:[]};
  const intake=await rpc(staff.c,'intake_rescued_animal',{p_report:report,p_data:intakeData});
  assert.equal(await rpc(staff.c,'intake_rescued_animal',{p_report:report,p_data:intakeData}),intake);
  assert.equal((await rpc(staff.c,'get_rescue_journey',{p_id:report})).intake_listing_id,intake);
  assert.equal((await rpc(reporter.c,'get_rescue_journey',{p_id:report})).intake_listing_id,null);
  assert(!(await rpc(reporter.c,'get_public_pets')).some(p=>p.id===intake));
  const reply=await rpc(staff.c,'send_shelter_message',{p_payload:{shelter_id:shelter,customer_id:reporter.id,context_type:'rescue',context_id:report,body:'Please tell our shelter team when you last saw the animal.'},p_key:randomUUID()});
  assert.equal(reply.context_type,'rescue');assert.equal(reply.context_id,report);
  console.log('PASS: private sanitized photo upload/retry, signed URL isolation, assignment-gated evidence, exact report details, contextual staff reply, and one linked unpublished animal intake.');
  const notices=(await reporter.c.from('notifications').select('*')).data.filter(n=>n.title==='Rescue report update');
  assert(notices.length>=2);assert(notices.every(n=>n.organization_id===shelter&&n.target_type==='rescue'&&n.target_id===report));
  await sql(`delete from public.memberships where user_id='${volunteer.id}' and organization_id='${shelter}';`);
  assert.equal((await rpc(volunteer.c,'get_volunteer_request',{p_id:requestId})).has_access,false);
  assert.equal((await rpc(volunteer.c,'get_my_volunteer_work')).assignments.length,0);
  assert.equal((await volunteer.c.from('rescue_assignments').select('*').eq('id',assignment)).data.length,0);
  console.log('PASS: selected-shelter Edge ingress/retry, guest volunteer answers/approval, foreign staff denial, offer privacy, accepted location/progress/completion, reporter notifications, and revocation.');
}finally{
  await Promise.all(clients.map(c=>c.removeAllChannels()));
  for(const report of reportIds){const listed=await admin.storage.from('rescue-evidence').list(report,{limit:1000});assert.ifError(listed.error);if(listed.data.length){const removed=await admin.storage.from('rescue-evidence').remove(listed.data.map(file=>`${report}/${file.name}`));assert.ifError(removed.error);}}
  if(actors.length){const users=actors.map(id=>`'${id}'`).join(',');await sql(`begin;
    delete from private.notification_outbox where notification_id in(select id from public.notifications where user_id in(${users}));
    delete from public.notifications where user_id in(${users});
    delete from public.status_history where entity_id in(select id from public.rescue_assignments where volunteer_id in(${users})) or entity_id in(select id from public.rescue_reports where reporter_id in(${users})) or entity_id in(select id from public.animals where organization_id='${shelter}') or entity_id in(select id from public.pet_listings where animal_id in(select id from public.animals where organization_id='${shelter}'));
    delete from public.audit_events where actor_id in(${users}) or entity_id in(select id from public.role_requests where user_id in(${users})) or entity_id in(select id from public.rescue_reports where reporter_id in(${users})) or entity_id in(select id from public.rescue_assignments where volunteer_id in(${users}));
    delete from public.rescue_assignments where volunteer_id in(${users});delete from public.rescue_reports where reporter_id in(${users});
    delete from public.conversation_reports where conversation_id in(select id from public.conversations where organization_id='${shelter}');
    delete from public.conversation_reads where conversation_id in(select id from public.conversations where organization_id='${shelter}');
    delete from public.messages where conversation_id in(select id from public.conversations where organization_id='${shelter}');
    delete from public.conversations where organization_id='${shelter}';
    delete from public.pet_listings where animal_id in(select id from public.animals where organization_id='${shelter}');
    delete from public.animals where organization_id='${shelter}';
    delete from public.role_requests where user_id in(${users});delete from public.memberships where user_id in(${users});
    delete from auth.users where id in(${users});delete from public.organizations where id in('${shelter}','${foreignShelter}');commit;`);
    console.log('Temporary rescue fixtures and Auth users removed.');}
}
