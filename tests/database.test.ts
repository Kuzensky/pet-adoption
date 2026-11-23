import { PGlite } from '@electric-sql/pglite';
import { beforeAll, afterAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

let db: PGlite;
const ids = {
  adopter: '10000000-0000-0000-0000-000000000001',
  other: '10000000-0000-0000-0000-000000000002',
  staff: '10000000-0000-0000-0000-000000000003',
  admin: '10000000-0000-0000-0000-000000000004',
  volunteer: '10000000-0000-0000-0000-000000000005',
};
const animal = '20000000-0000-0000-0000-000000000001',
  listing = '30000000-0000-0000-0000-000000000001';
const answers = {
  home: 'A quiet home with a secure yard.',
  experience: 'I have cared for dogs for five years.',
  care_plan: 'Daily walks, routine veterinary visits and enrichment.',
  contact: 'adopter@example.org',
  consent: true,
};
const checklist = {
  home_reviewed: true,
  care_discussed: true,
  consent_confirmed: true,
  interview_completed: true,
};
const adopterHandover={care_received:true,support_understood:true,ready_for_handover:true};
const staffHandover={identity_checked:true,care_discussed:true,records_shared:true,adopter_acknowledged:true};
async function as(role: keyof typeof ids | 'anon' | 'service_role') {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    role in ids ? ids[role as keyof typeof ids] : '',
  ]);
  await db.exec(
    `set role ${role === 'anon' ? 'anon' : role === 'service_role' ? 'service_role' : 'authenticated'}`,
  );
}
async function rpc(name: string, ...args: unknown[]) {
  const r = await db.query<Record<string, unknown>>(
    `select public.${name}(${args.map((_, i) => `$${i + 1}`).join(',')}) as result`,
    args,
  );
  return r.rows[0]?.result;
}
async function apply(who: keyof typeof ids = 'adopter') {
  await as(who);
  return String(await rpc('submit_application', listing, answers, crypto.randomUUID()));
}
async function interview(id: string) {
  await as('staff');
  await rpc('start_application_review', id, 'Reviewed application');
  await rpc(
    'schedule_application_interview',
    id,
    'Interview arranged',
    new Date(Date.now() + 86400000).toISOString(),
    'Meet at the shelter reception.',
  );
}
async function query(sql: string) {
  await db.exec('reset role');
  return (await db.query(sql)).rows as Record<string, unknown>[];
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    alter default privileges grant execute on functions to anon,authenticated;
    create schema auth; grant usage on schema auth to anon,authenticated,service_role;
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid; $$;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text); alter table storage.objects enable row level security; grant usage on schema storage to anon,authenticated; grant select on storage.objects to anon,authenticated;
  `);
  for (const file of readdirSync('supabase/migrations').sort())
    await db.exec(readFileSync(`supabase/migrations/${file}`, 'utf8'));
  for (const [name, id] of Object.entries(ids))
    await db.query(
      `insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values($1,$2,now(),$3)`,
      [id, `${name}@example.org`, { full_name: name, role: 'admin' }],
    );
  for (const role of ['staff', 'admin', 'volunteer'] as const)
    await db.query('insert into public.memberships(user_id,role) values($1,$2)', [ids[role], role]);
  await db.exec(`insert into public.adopter_profiles(user_id,age,city,contact,consent_version,completed_at)
    select id,25,'Test city',email,'2026-11-v1',now() from auth.users;`);
  await db.query("insert into public.animals(id,name) values($1,'Test pet')", [animal]);
  await db.query(
    `insert into public.pet_listings(id,animal_id,name,species,breed,age_group,age_label,size,sex,description,care_requirements,status) values($1,$2,'Test pet','dog','Mix','young','2 years','medium','male','A friendly pet who needs a loving home.','Daily walks and regular care.','published')`,
    [listing, animal],
  );
  await db.query(
    "insert into public.pet_media(listing_id,path,alt_text,position) values($1,$2,'A test pet',0)",
    [listing, `${listing}/test.jpg`],
  );
}, 30000);
beforeEach(async () => {
  await db.exec('reset role; begin');
});
afterEach(async () => {
  await db.exec('rollback; reset role');
});
afterAll(async () => {
  await db.close();
});

describe('database security and adoption invariants', () => {
  it('ranks preference matches across the full catalog before applying the suggestion limit',async()=>{
    await db.query("update public.adopter_profiles set species=array['cat'],pet_ages=array['senior'],pet_sizes=array['small'] where user_id=$1",[ids.adopter]);
    const preferredAnimal=crypto.randomUUID(),preferred=crypto.randomUUID();
    await db.query("insert into public.animals(id,name) values($1,'Older cat')",[preferredAnimal]);
    await db.query(`insert into public.pet_listings(id,animal_id,name,species,breed,age_group,age_label,size,sex,description,care_requirements,status,created_at)
      values($1,$2,'Older cat','cat','Mixed','senior','10 years','small','unknown','A quiet cat who needs a home.','Routine care and enrichment.','published',now()-interval '2 years')`,[preferred,preferredAnimal]);
    await db.exec(`do $$ declare animal uuid;begin for i in 1..55 loop insert into public.animals(name) values('Recent dog '||i) returning id into animal;
      insert into public.pet_listings(animal_id,name,species,breed,age_group,age_label,size,sex,description,care_requirements,status)
      values(animal,'Recent dog '||i,'dog','Mixed','young','2 years','large','unknown','A friendly dog who needs a home.','Routine care and exercise.','published');end loop;end $$;`);
    await as('adopter');const suggestions=await rpc('get_pet_suggestions') as {pet:Record<string,unknown>;matches:string[]}[];
    expect(suggestions).toHaveLength(6);expect(suggestions[0].pet.id).toBe(preferred);expect(suggestions[0].matches).toEqual(['species','age','size']);
    expect(suggestions[0].pet).not.toHaveProperty('internal_notes');expect(suggestions[0].pet).not.toHaveProperty('contact');
    await as('other');expect((await rpc('get_pet_suggestions') as {matches:string[]}[]).every(s=>s.matches.length===0)).toBe(true);
  });
  it('allows only the shelter administrator to update public visiting and adoption information with version checks',async()=>{
    const shelter='00000000-0000-0000-0000-000000000001';
    await as('admin');const updated=await rpc('update_shelter_profile',shelter,1,{opening_hours:'Visits by appointment on weekends.',adoption_requirements:'Application and care discussion required.',adoption_process:'Apply, meet, then arrange handover.'}) as Record<string,unknown>;
    expect(updated.profile_version).toBe(2);
    await as('anon');const rows=await db.query<Record<string,unknown>>('select * from public.get_shelters($1)',[shelter]);
    expect(rows.rows[0].opening_hours).toBe('Visits by appointment on weekends.');expect(rows.rows[0]).not.toHaveProperty('internal_notes');
    await as('admin');await expect(rpc('update_shelter_profile',shelter,1,{name:'Stale edit'})).rejects.toThrow(/Reload before saving/);
  });
  it('does not let ordinary staff edit a shelter public profile',async()=>{
    await as('staff');await expect(rpc('update_shelter_profile','00000000-0000-0000-0000-000000000001',1,{name:'Unauthorized edit'})).rejects.toThrow(/Administrator access/);
  });
  it('does not let one shelter administrator edit another shelter public profile',async()=>{
    const foreign=crypto.randomUUID();await db.query('insert into public.organizations(id,name) values($1,$2)',[foreign,'Other shelter']);
    await as('admin');await expect(rpc('update_shelter_profile',foreign,1,{name:'Unauthorized cross-shelter edit'})).rejects.toThrow(/Administrator access/);
  });
  it('returns only owned volunteer work and targets decisions at the exact request',async()=>{
    await as('adopter');const id=await rpc('request_volunteer_access','I want to help care for rescued animals.','00000000-0000-0000-0000-000000000001',
      {availability:'Saturday mornings',experience:'Animal care and safe handling experience.',contact:'09000000000',consent:true},crypto.randomUUID());
    expect((await rpc('get_my_volunteer_work') as {requests:unknown[]}).requests).toHaveLength(1);
    await as('other');expect((await rpc('get_my_volunteer_work') as {requests:unknown[]}).requests).toHaveLength(0);
    await as('admin');await rpc('decide_role_request',id,true,'Availability, consent, and experience reviewed.');
    await as('adopter');const detail=await rpc('get_volunteer_request',id) as {has_access:boolean;request:Record<string,unknown>};
    expect(detail.has_access).toBe(true);expect(detail.request.status).toBe('approved');
    const notice=(await db.query<Record<string,unknown>>('select * from public.notifications')).rows.find(n=>n.title==='Volunteer request reviewed');
    expect(notice?.target_type).toBe('volunteer_request');expect(notice?.target_id).toBe(id);
  });
  it('lets the owning shelter start a reporter conversation using validated rescue context',async()=>{
    const report=crypto.randomUUID(),shelter='00000000-0000-0000-0000-000000000001';
    await db.query(`insert into public.rescue_reports(id,reporter_id,reporter_name,reporter_contact,description,location_details,urgency,idempotency_key,payload_hash)
      values($1,$2,'Reporter','09000000000','An injured dog near the roadside.','Private exact address','normal',$3,'fixture')`,[report,ids.adopter,crypto.randomUUID()]);
    await as('staff');const payload={shelter_id:shelter,customer_id:ids.adopter,context_type:'rescue',context_id:report,body:'When did you last see the animal?'};
    const key=crypto.randomUUID(),message=await rpc('send_shelter_message',payload,key) as Record<string,unknown>;
    expect(message.sender_side).toBe('shelter');expect(message.sender_id).toBe(ids.staff);
    expect((await rpc('send_shelter_message',payload,key) as Record<string,unknown>).id).toBe(message.id);
    await as('adopter');expect(await rpc('get_conversations')).toHaveLength(1);
    expect((await rpc('get_conversation_messages',message.conversation_id) as Record<string,unknown>[])[0].body).toBe(payload.body);
  });
  it('does not let staff start an unrelated customer conversation without a specific authorized case',async()=>{
    await as('staff');await expect(rpc('send_shelter_message',{shelter_id:'00000000-0000-0000-0000-000000000001',customer_id:ids.other,body:'Unrelated contact'},crypto.randomUUID())).rejects.toThrow(/authorized customer case/);
  });
  it('keeps rescue photos private and grants an assigned volunteer access only while accepted', async () => {
    const report=crypto.randomUUID(),key=crypto.randomUUID(),path=`${report}/${crypto.randomUUID()}.jpg`,hash='a'.repeat(64);
    await db.query(`insert into public.rescue_reports(id,reporter_id,reporter_name,reporter_contact,description,location_details,urgency,status,idempotency_key,payload_hash)
      values($1,$2,'Reporter','09000000000','An injured dog near the roadside.','Private exact address','normal','triaged',$3,'fixture')`,[report,ids.adopter,crypto.randomUUID()]);
    await db.query("insert into storage.objects(bucket_id,name) values('rescue-evidence',$1)",[path]);
    await as('service_role');
    const photo=await rpc('register_rescue_media',ids.adopter,report,key,hash,'Observed condition of the animal',path) as Record<string,unknown>;
    expect((await rpc('register_rescue_media',ids.adopter,report,key,hash,'Observed condition of the animal',path) as Record<string,unknown>).id).toBe(photo.id);
    await as('other');expect((await db.query("select * from storage.objects where bucket_id='rescue-evidence'")).rows).toHaveLength(0);
    await as('adopter');expect((await db.query("select * from storage.objects where bucket_id='rescue-evidence'")).rows).toHaveLength(1);
    await as('staff');const assignment=await rpc('assign_rescue_report',report,ids.volunteer,'Keep a safe distance and call shelter staff.');
    await as('volunteer');let journey=await rpc('get_assignment_journey',assignment) as Record<string,unknown>;
    expect(journey.location_details).toBeNull();expect(journey.photos).toEqual([]);
    expect((await db.query("select * from storage.objects where bucket_id='rescue-evidence'")).rows).toHaveLength(0);
    await rpc('accept_assignment',assignment,'I can safely help with this task.');
    journey=await rpc('get_assignment_journey',assignment) as Record<string,unknown>;
    expect(journey.location_details).toBe('Private exact address');expect(journey.photos).toHaveLength(1);
    expect((await db.query("select * from storage.objects where bucket_id='rescue-evidence'")).rows).toHaveLength(1);
    await rpc('complete_assignment',assignment,'Animal delivered safely to shelter staff.');
    expect((await rpc('get_assignment_journey',assignment) as Record<string,unknown>).location_details).toBeNull();
    expect((await db.query("select * from storage.objects where bucket_id='rescue-evidence'")).rows).toHaveLength(0);
  });
  it('denies unrelated users access to legacy ownerless reports and their upload command', async () => {
    const report=crypto.randomUUID();
    await db.query(`insert into public.rescue_reports(id,reporter_id,reporter_name,reporter_contact,description,location_details,urgency,idempotency_key,payload_hash)
      values($1,null,'Reporter','09000000000','An injured dog near the roadside.','Private exact address','normal',$2,'fixture')`,[report,crypto.randomUUID()]);
    await as('other');await db.exec('savepoint legacy_read');
    await expect(rpc('get_rescue_journey',report)).rejects.toThrow(/not accessible/);
    await db.exec('rollback to savepoint legacy_read');await as('service_role');
    await expect(rpc('authorize_rescue_upload',ids.other,report,crypto.randomUUID(),'a'.repeat(64),'Photo description')).rejects.toThrow(/Only the reporter/);
  });
  it('links resolved rescues to one private draft intake and preserves review before publication', async () => {
    const report=crypto.randomUUID();
    await db.query(`insert into public.rescue_reports(id,reporter_id,reporter_name,reporter_contact,description,location_details,urgency,status,idempotency_key,payload_hash)
      values($1,$2,'Reporter','09000000000','An injured dog near the roadside.','Private exact address','normal','resolved',$3,'fixture')`,[report,ids.adopter,crypto.randomUUID()]);
    const data={name:'Rescued pet',species:'dog',breed:'Mixed breed',age_group:'adult',age_label:'About 3 years',size:'medium',sex:'unknown',
      description:'A calm dog assessed by the shelter team.',care_requirements:'Routine care and a veterinary assessment.',temperament:[]};
    await as('staff');const draft=await rpc('intake_rescued_animal',report,data);
    expect(await rpc('intake_rescued_animal',report,data)).toBe(draft);
    const journey=await rpc('get_rescue_journey',report) as Record<string,unknown>;expect(journey.intake_listing_id).toBe(draft);
    await as('adopter');expect((await rpc('get_rescue_journey',report) as Record<string,unknown>).intake_listing_id).toBeNull();
    await as('anon');expect((await db.query('select * from public.get_public_pets()')).rows.some(p=>(p as Record<string,unknown>).id===draft)).toBe(false);
    const rows=await query(`select status from public.pet_listings where id='${draft}'`);expect(rows[0].status).toBe('draft');
  });
  it('does not allow intake before rescue resolution', async () => {
    const report=crypto.randomUUID();
    await db.query(`insert into public.rescue_reports(id,reporter_id,reporter_name,reporter_contact,description,location_details,urgency,idempotency_key,payload_hash)
      values($1,$2,'Reporter','09000000000','An injured dog near the roadside.','Private exact address','normal',$3,'fixture')`,[report,ids.adopter,crypto.randomUUID()]);
    await as('staff');await expect(rpc('intake_rescued_animal',report,{})).rejects.toThrow(/Resolve the rescue/);
  });
  it('routes persistent guest rescue reports only to the explicitly selected shelter', async () => {
    const selected='00000000-0000-0000-0000-000000000099';
    await db.query('insert into public.organizations(id,name) values($1,$2)',[selected,'Receiving shelter']);
    await db.query('update auth.users set is_anonymous=true where id=$1',[ids.adopter]);
    await as('service_role');
    const data={organization_id:selected,consent:true,reporter_name:'Guest reporter',reporter_contact:'09000000000',
      description:'A small dog appears injured near the roadside.',location_details:'Private landmark beside the blue gate',urgency:'normal',idempotency_key:crypto.randomUUID()};
    const id=await rpc('ingest_rescue_report',data,ids.adopter,'routing-test','hash');
    expect(await rpc('ingest_rescue_report',data,ids.adopter,'routing-test','hash')).toBe(id);
    await as('staff');expect((await db.query('select * from public.rescue_reports')).rows).toHaveLength(0);
    await as('adopter');const report=(await db.query<Record<string,unknown>>('select * from public.rescue_reports')).rows[0];
    expect(report.organization_id).toBe(selected);
    const notification=(await db.query<Record<string,unknown>>('select * from public.notifications')).rows.find(n=>n.target_id===id);
    expect(notification?.organization_id).toBe(selected);expect(notification?.target_type).toBe('rescue');
  });
  it('requires a receiving shelter, persistent completed profile, and report consent at service ingress', async () => {
    await as('service_role');
    await expect(rpc('ingest_rescue_report',{},null,'routing-test','hash')).rejects.toThrow(/onboarding/);
  });
  it('does not accept a rescue report without a chosen shelter', async () => {
    await as('service_role');
    await expect(rpc('ingest_rescue_report',{consent:true},ids.adopter,'routing-test','hash')).rejects.toThrow(/Choose the shelter/);
  });
  it('stores volunteer answers and a profile snapshot with a safe retry key for a guest', async () => {
    await db.query('update auth.users set is_anonymous=true where id=$1',[ids.adopter]);
    await as('adopter');
    const details={availability:'Saturday mornings',experience:'New volunteer willing to attend training.',contact:'09000000000',consent:true};
    const key=crypto.randomUUID(),shelter='00000000-0000-0000-0000-000000000001';
    const id=await rpc('request_volunteer_access','I would like to help with animal care.',shelter,details,key);
    expect(await rpc('request_volunteer_access','I would like to help with animal care.',shelter,details,key)).toBe(id);
    const row=(await db.query<Record<string,unknown>>('select * from public.role_requests')).rows[0];
    expect(row.details).toEqual(details);expect(row.profile_snapshot).toHaveProperty('age',25);
    await as('other');expect((await db.query('select * from public.role_requests')).rows).toHaveLength(0);
    await as('admin');await rpc('decide_role_request',id,true,'Availability and experience reviewed with applicant.');
    await as('adopter');expect((await db.query("select * from public.memberships where role='volunteer'")).rows).toHaveLength(1);
  });
  it('requires explicit volunteer consent and structured availability/contact answers', async () => {
    await as('adopter');await expect(rpc('request_volunteer_access','I would like to support the shelter.',
      '00000000-0000-0000-0000-000000000001',{},crypto.randomUUID())).rejects.toThrow(/availability, experience, contact/);
  });
  it('returns only volunteers approved at the requested shelter and denies unrelated staff', async () => {
    const shelter='00000000-0000-0000-0000-000000000001';
    await as('staff');const volunteers=await rpc('get_shelter_volunteers',shelter) as {id:string}[];
    expect(volunteers.map(v=>v.id)).toEqual([ids.volunteer]);
    await as('other');await expect(rpc('get_shelter_volunteers',shelter)).rejects.toThrow(/Staff access/);
  });
  it('combines owned guest records without exposing the service-only merge command',async()=>{
    await db.query('update auth.users set is_anonymous=true where id=$1',[ids.adopter]);
    await as('adopter');await rpc('set_saved_pet',listing,true);
    const shelter='00000000-0000-0000-0000-000000000001';
    const first=await rpc('send_shelter_message',{shelter_id:shelter,body:'Guest inquiry'},crypto.randomUUID()) as Record<string,unknown>;
    await as('other');const second=await rpc('send_shelter_message',{shelter_id:shelter,body:'Account inquiry'},crypto.randomUUID()) as Record<string,unknown>;
    await db.exec('savepoint no_client_merge');
    await expect(rpc('merge_guest_account_records',ids.adopter,ids.other)).rejects.toThrow(/permission denied/);
    await db.exec('rollback to savepoint no_client_merge');await as('service_role');
    const result=await rpc('merge_guest_account_records',ids.adopter,ids.other) as Record<string,unknown>;
    expect(result.saved_pets).toBe(1);expect(await rpc('merge_guest_account_records',ids.adopter,ids.other)).toEqual(result);
    await as('other');expect(await rpc('get_saved_pets')).toHaveLength(1);
    const threads=await rpc('get_conversations') as Record<string,unknown>[];expect(threads).toHaveLength(1);
    expect(threads[0].id).toBe(second.conversation_id);
    expect((await rpc('get_conversation',first.conversation_id) as Record<string,unknown>).id).toBe(second.conversation_id);
    const messages=await rpc('get_conversation_messages',second.conversation_id) as Record<string,unknown>[];
    expect(messages.map(m=>m.body)).toEqual(['Guest inquiry','Account inquiry']);expect(messages.every(m=>m.sender_id===ids.other)).toBe(true);
    await as('adopter');expect(await rpc('get_saved_pets')).toEqual([]);
    await expect(rpc('save_my_adopter_profile',{full_name:'Guest again'},false)).rejects.toThrow(/saved to an account/);
  });
  it('retains an existing guest reservation and both histories when accounts have duplicate applications',async()=>{
    await db.query('update auth.users set is_anonymous=true where id=$1',[ids.adopter]);
    const guest=await apply();const target=await apply('other');await interview(guest);await rpc('approve_application',guest,'Checklist reviewed',checklist);
    await as('service_role');const result=await rpc('merge_guest_account_records',ids.adopter,ids.other) as Record<string,unknown>;
    expect(result.duplicates_closed).toBe(1);
    await as('other');const apps=await rpc('get_applications') as Record<string,unknown>[];
    expect(apps).toHaveLength(2);expect(apps.find(a=>a.id===guest)?.status).toBe('approved');expect(apps.find(a=>a.id===target)?.status).toBe('withdrawn');
    expect((await query(`select status from public.animals where id='${animal}'`))[0].status).toBe('on_hold');
  });
  it('retains a completed adoption, handover, and aftercare under the existing account',async()=>{
    await db.query('update auth.users set is_anonymous=true where id=$1',[ids.adopter]);
    const id=await apply();await interview(id);await rpc('approve_application',id,'Checklist reviewed',checklist);
    await as('adopter');await rpc('acknowledge_adoption_handover',id,adopterHandover);
    await as('staff');await rpc('complete_placement',id,'Handover discussion completed',staffHandover);
    await as('service_role');await rpc('merge_guest_account_records',ids.adopter,ids.other);
    await as('other');const journey=await rpc('get_adoption_journey',id) as {application:Record<string,unknown>;handover:Record<string,unknown>;follow_ups:unknown[]};
    expect(journey.application.status).toBe('placement_completed');expect(journey.application.adopter_id).toBe(ids.other);
    expect(journey.handover.completed_at).toBeTruthy();expect(journey.follow_ups).toHaveLength(2);
  });
  it('does not allow privileged anonymous memberships to be transferred through an account merge',async()=>{
    await db.query('update auth.users set is_anonymous=true where id=$1',[ids.staff]);
    await as('service_role');await expect(rpc('merge_guest_account_records',ids.staff,ids.other)).rejects.toThrow(/cannot be merged automatically/);
  });
  it('archives conflicting guest drafts instead of deleting their answers',async()=>{
    await db.query('update auth.users set is_anonymous=true where id=$1',[ids.adopter]);
    await as('adopter');await rpc('save_application_draft',listing,{home:'Original guest home answer'});
    await as('other');await rpc('save_application_draft',listing,{home:'Existing account home answer'});
    await as('service_role');await rpc('merge_guest_account_records',ids.adopter,ids.other);
    await as('other');const drafts=await rpc('get_application_drafts') as Record<string,unknown>[];
    expect(drafts[0].answers).toMatchObject({home:'Existing account home answer'});
    const merges=await rpc('get_my_account_merges') as {guest_drafts:{answers:Record<string,unknown>}[]}[];
    expect(merges[0].guest_drafts[0].answers.home).toBe('Original guest home answer');
  });
  it('creates a retry-safe meeting proposal, accepts an adopter response, and never approves by finishing a meeting', async () => {
    const id=await apply();await as('staff');await rpc('start_application_review',id,'Review started');
    const when=new Date(Date.now()+86400000).toISOString(),key=crypto.randomUUID();
    const appointment=await rpc('propose_adoption_appointment',id,'meet_pet',when,'Meet at the shelter reception.',key) as Record<string,unknown>;
    const retry=await rpc('propose_adoption_appointment',id,'meet_pet',when,'Meet at the shelter reception.',key) as Record<string,unknown>;
    expect(retry.id).toBe(appointment.id);expect(appointment.status).toBe('proposed');expect(appointment).not.toHaveProperty('client_payload');
    await as('adopter');await rpc('respond_adoption_appointment',appointment.id,1,'confirm','');
    await as('staff');await rpc('finish_adoption_appointment',appointment.id,2,'completed','Met the adopter and discussed care.');
    await as('adopter');
    const journey=await rpc('get_adoption_journey',id) as {application:Record<string,unknown>;appointments:Record<string,unknown>[]};
    expect(journey.application.status).toBe('interview');expect(journey.appointments[0].status).toBe('completed');
    expect((await rpc('get_conversation_messages',(await rpc('get_conversations') as Record<string,unknown>[])[0].id) as Record<string,unknown>[])
      .some(m=>m.sender_side==='system'&&m.context_type==='appointment')).toBe(true);
  });
  it('rejects stale appointment responses and preserves a reschedule request until the shelter proposes another time', async () => {
    const id=await apply();await interview(id);await as('adopter');
    const journey=await rpc('get_adoption_journey',id) as {appointments:Record<string,unknown>[]};
    const first=journey.appointments[0];
    await rpc('respond_adoption_appointment',first.id,1,'request_reschedule','Could we meet on another day?');
    await db.exec('savepoint stale_response');
    await expect(rpc('respond_adoption_appointment',first.id,1,'confirm','')).rejects.toThrow(/changed/);
    await db.exec('rollback to savepoint stale_response');
    await as('staff');
    const next=await rpc('propose_adoption_appointment',id,'interview',new Date(Date.now()+172800000).toISOString(),'Please meet at the front desk.',crypto.randomUUID()) as Record<string,unknown>;
    expect(next.id).not.toBe(first.id);
    const rows=await query(`select status from public.adoption_appointments where application_id='${id}' order by created_at,id`);
    expect(rows.map(r=>r.status).sort()).toEqual(['cancelled','proposed']);
  });
  it('does not allow another customer to see or respond to an appointment', async () => {
    const id=await apply();await interview(id);await as('adopter');
    const journey=await rpc('get_adoption_journey',id) as {appointments:Record<string,unknown>[]};
    await as('other');expect((await db.query('select * from public.adoption_appointments')).rows).toHaveLength(0);
    await expect(rpc('respond_adoption_appointment',journey.appointments[0].id,1,'confirm','')).rejects.toThrow(/not accessible/);
  });
  it('cancels active appointments when the applicant withdraws while retaining their journey history', async () => {
    const id=await apply();await interview(id);await as('adopter');await rpc('withdraw_application',id,'My circumstances have changed.');
    const journey=await rpc('get_adoption_journey',id) as {appointments:Record<string,unknown>[];application:Record<string,unknown>};
    expect(journey.application.status).toBe('withdrawn');expect(journey.appointments[0].status).toBe('cancelled');
    expect((await rpc('get_adoption_tasks') as {appointments:unknown[]}).appointments).toHaveLength(0);
  });
  it('requires the adopter’s handover acknowledgment even when staff completed their checklist', async () => {
    const id=await apply();await interview(id);await rpc('approve_application',id,'Checklist reviewed',checklist);
    await expect(rpc('complete_placement',id,'Handover discussion completed',staffHandover)).rejects.toThrow(/adopter must acknowledge/);
  });
  it('creates private 7- and 30-day follow-ups only after a fully acknowledged handover', async () => {
    const id=await apply();await interview(id);await rpc('approve_application',id,'Checklist reviewed',checklist);
    await as('adopter');await rpc('acknowledge_adoption_handover',id,adopterHandover);
    await as('staff');await rpc('complete_placement',id,'Handover and care discussion completed',staffHandover);
    await as('adopter');
    const journey=await rpc('get_adoption_journey',id) as {follow_ups:Record<string,unknown>[];handover:Record<string,unknown>};
    expect(journey.follow_ups.map(f=>f.day_number)).toEqual([7,30]);expect(journey.handover.completed_at).toBeTruthy();
    expect(Date.parse(String(journey.follow_ups[1].due_at))-Date.parse(String(journey.follow_ups[0].due_at))).toBe(23*86400000);
    await as('other');expect((await db.query('select * from public.adoption_follow_ups')).rows).toHaveLength(0);
    await expect(rpc('get_adoption_journey',id)).rejects.toThrow(/not accessible/);
  });
  it('records a due aftercare update, flags requested help, and exposes the shelter response to the adopter', async () => {
    const id=await apply();await interview(id);await rpc('approve_application',id,'Checklist reviewed',checklist);
    await as('adopter');await rpc('acknowledge_adoption_handover',id,adopterHandover);
    await as('staff');await rpc('complete_placement',id,'Handover and care discussion completed',staffHandover);
    await db.exec('reset role');
    const follow=(await db.query<{id:string}>("update public.adoption_follow_ups set due_at=now()-interval '1 day' where application_id=$1 and day_number=7 returning id",[id])).rows[0];
    await as('adopter');await rpc('submit_adoption_follow_up',follow.id,1,'Settling well, but I would appreciate feeding advice.',true);
    await as('staff');await rpc('review_adoption_follow_up',follow.id,2,'We will discuss a suitable feeding routine in our conversation.');
    await as('adopter');const journey=await rpc('get_adoption_journey',id) as {follow_ups:Record<string,unknown>[]};
    expect(journey.follow_ups[0]).toMatchObject({needs_help:true,version:3,response_message:'We will discuss a suitable feeding routine in our conversation.'});
    expect(journey.follow_ups[0].reviewed_at).toBeTruthy();
  });
  it('does not accept a check-in before its scheduled due date', async () => {
    const id=await apply();await interview(id);await rpc('approve_application',id,'Checklist reviewed',checklist);
    await as('adopter');await rpc('acknowledge_adoption_handover',id,adopterHandover);
    await as('staff');await rpc('complete_placement',id,'Handover and care discussion completed',staffHandover);
    await as('adopter');const journey=await rpc('get_adoption_journey',id) as {follow_ups:Record<string,unknown>[]};
    await expect(rpc('submit_adoption_follow_up',journey.follow_ups[0].id,1,'An early check-in that should wait.',false)).rejects.toThrow(/not due yet/);
  });
  it('removes appointment and aftercare access immediately when staff membership is revoked', async () => {
    const id=await apply();await interview(id);await rpc('approve_application',id,'Checklist reviewed',checklist);
    await as('adopter');await rpc('acknowledge_adoption_handover',id,adopterHandover);
    await as('staff');await rpc('complete_placement',id,'Handover and care discussion completed',staffHandover);
    await db.exec('reset role');await db.query("delete from public.memberships where user_id=$1 and role='staff'",[ids.staff]);
    await as('staff');expect((await db.query('select * from public.adoption_appointments')).rows).toHaveLength(0);
    expect((await db.query('select * from public.adoption_follow_ups')).rows).toHaveLength(0);
    expect((await db.query('select * from public.handover_acknowledgments')).rows).toHaveLength(0);
    await expect(rpc('get_adoption_journey',id)).rejects.toThrow(/not accessible/);
  });
  it('persists saved pets privately and retains their public identity after adoption', async () => {
    await as('adopter');
    await rpc('set_saved_pet',listing,true);
    await rpc('set_saved_pet',listing,true);
    const saved=await rpc('get_saved_pets') as {pet:Record<string,unknown>;is_listed:boolean}[];
    expect(saved).toHaveLength(1);expect(saved[0].pet.name).toBe('Test pet');
    expect(saved[0].pet).not.toHaveProperty('internal_notes');
    await as('other');expect(await rpc('get_saved_pets')).toEqual([]);
    expect((await db.query('select * from public.saved_pets')).rows).toHaveLength(0);
    await db.exec('reset role');await db.query("update public.animals set status='adopted' where id=$1",[animal]);
    await as('adopter');
    const archived=await rpc('get_saved_pets') as {pet:Record<string,unknown>;is_listed:boolean}[];
    expect(archived[0].pet.name).toBe('Test pet');expect(archived[0].pet.availability).toBe('adopted');expect(archived[0].is_listed).toBe(false);
    await rpc('set_saved_pet',listing,false);expect(await rpc('get_saved_pets')).toEqual([]);
  });
  it('resumes partial application answers with one stable submission key and removes the draft on submit', async () => {
    await as('adopter');
    const first=await rpc('save_application_draft',listing,{home:'Started answer'}) as Record<string,unknown>;
    const second=await rpc('save_application_draft',listing,answers) as Record<string,unknown>;
    expect(second.idempotency_key).toBe(first.idempotency_key);
    await as('other');expect(await rpc('get_application_drafts')).toEqual([]);
    expect((await db.query('select * from public.application_drafts')).rows).toHaveLength(0);
    await rpc('delete_application_draft',listing);
    await as('adopter');
    const drafts=await rpc('get_application_drafts') as Record<string,unknown>[];
    expect(drafts).toHaveLength(1);expect(drafts[0].answers).toEqual(answers);
    const application=await rpc('submit_application',listing,answers,first.idempotency_key);
    expect(await rpc('get_application_drafts')).toEqual([]);
    expect(await rpc('submit_application',listing,answers,first.idempotency_key)).toBe(application);
  });
  it('does not let a caller hide arbitrary fields in an adoption draft', async () => {
    await as('adopter');
    await expect(rpc('save_application_draft',listing,{adopter_id:ids.other,status:'approved'})).rejects.toThrow(/valid application answers/);
  });
  it('shares sanitized attachment metadata only with the conversation participants', async () => {
    const shelter='00000000-0000-0000-0000-000000000001',path=`${shelter}/${ids.adopter}/photo.jpg`;
    await db.query("insert into storage.objects(bucket_id,name) values('chat-attachments',$1)",[path]);
    await as('service_role');
    const attachment=await rpc('register_chat_attachment',ids.adopter,shelter,ids.adopter,path,'A photo of my garden') as Record<string,unknown>;
    await as('adopter');
    const sent=await rpc('send_shelter_message',{shelter_id:shelter,body:'',attachment_id:attachment.id},crypto.randomUUID()) as Record<string,unknown>;
    expect(sent.attachment).toMatchObject({path,alt_text:'A photo of my garden'});
    await as('other');
    expect((await db.query("select name from storage.objects where bucket_id='chat-attachments'")).rows).toHaveLength(0);
    await expect(rpc('send_shelter_message',{shelter_id:shelter,body:'Stolen image',attachment_id:attachment.id},crypto.randomUUID()))
      .rejects.toThrow(/does not belong/);
  });
  it('allows the authorized shelter staff to read a shared photo but denies staff from other shelters', async () => {
    const shelter='00000000-0000-0000-0000-000000000001',path=`${shelter}/${ids.adopter}/shared.jpg`;
    await db.query("insert into storage.objects(bucket_id,name) values('chat-attachments',$1)",[path]);
    await as('service_role');
    const attachment=await rpc('register_chat_attachment',ids.adopter,shelter,ids.adopter,path,'A shared photo') as Record<string,unknown>;
    await as('adopter');await rpc('send_shelter_message',{shelter_id:shelter,body:'',attachment_id:attachment.id},crypto.randomUUID());
    await as('staff');expect((await db.query("select name from storage.objects where bucket_id='chat-attachments'")).rows).toHaveLength(1);
    await db.exec('reset role');await db.query("delete from public.memberships where user_id=$1 and role='staff'",[ids.staff]);
    const otherShelter=crypto.randomUUID();await db.query("insert into public.organizations(id,name) values($1,'Other shelter')",[otherShelter]);
    await db.query("insert into public.memberships(user_id,organization_id,role) values($1,$2,'staff')",[ids.staff,otherShelter]);
    await as('staff');expect((await db.query("select name from storage.objects where bucket_id='chat-attachments'")).rows).toHaveLength(0);
  });
  it('lets a shelter administrator review reports while denying unrelated people', async () => {
    const shelter='00000000-0000-0000-0000-000000000001';
    await as('adopter');
    const sent=await rpc('send_shelter_message',{shelter_id:shelter,body:'Hello'},crypto.randomUUID()) as Record<string,unknown>;
    await rpc('report_conversation',sent.conversation_id,'Please review this conversation');
    await as('admin');expect((await rpc('get_conversation_reports',shelter) as unknown[])).toHaveLength(1);
    await as('staff');await expect(rpc('get_conversation_reports',shelter)).rejects.toThrow(/Administrator/);
  });
  it('never trusts a caller-supplied message sender or allows direct table writes', async () => {
    await as('adopter');
    const sent=await rpc('send_shelter_message',{shelter_id:'00000000-0000-0000-0000-000000000001',body:'Hello',sender_id:ids.admin,sender_side:'shelter'},crypto.randomUUID()) as Record<string,unknown>;
    expect(sent.sender_id).toBe(ids.adopter);expect(sent.sender_side).toBe('customer');
    await expect(db.query('update public.messages set body=$1 where id=$2',['Forged',sent.id])).rejects.toThrow(/permission denied/);
  });
  it('creates a conversation only on first send and reuses it for pet inquiries', async () => {
    await as('adopter');
    const shelter='00000000-0000-0000-0000-000000000001';
    expect(await rpc('find_shelter_conversation',shelter)).toBeNull();
    const first=await rpc('send_shelter_message',{shelter_id:shelter,body:'May I meet this pet?',context_type:'listing',context_id:listing},crypto.randomUUID()) as Record<string,unknown>;
    const second=await rpc('send_shelter_message',{shelter_id:shelter,body:'I can visit next week.'},crypto.randomUUID()) as Record<string,unknown>;
    expect(first.conversation_id).toBe(second.conversation_id);
    expect(first.context_name).toBe('Test pet');
    expect(first.sender_name).toBe('adopter');
    expect(first.sender_side).toBe('customer');
    expect(first).not.toHaveProperty('client_payload');
    const threads=await rpc('get_conversations') as Record<string,unknown>[];
    expect(threads).toHaveLength(1);
  });
  it('keeps different customers and shelters in separate conversations', async () => {
    const shelter='00000000-0000-0000-0000-000000000001';
    await as('adopter');
    const first=await rpc('send_shelter_message',{shelter_id:shelter,body:'My private question'},crypto.randomUUID()) as Record<string,unknown>;
    await as('other');
    const second=await rpc('send_shelter_message',{shelter_id:shelter,body:'My other question'},crypto.randomUUID()) as Record<string,unknown>;
    expect(first.conversation_id).not.toBe(second.conversation_id);
    expect((await db.query('select * from public.messages')).rows).toHaveLength(1);
    await expect(rpc('get_conversation_messages',first.conversation_id)).rejects.toThrow(/not accessible/);
  });
  it('derives shelter reply authorship and read receipts from the authenticated actor', async () => {
    const shelter='00000000-0000-0000-0000-000000000001';
    await as('adopter');
    const sent=await rpc('send_shelter_message',{shelter_id:shelter,body:'Hello'},crypto.randomUUID()) as Record<string,unknown>;
    await as('staff');
    const inbox=await rpc('get_conversations',shelter) as Record<string,unknown>[];
    expect(inbox[0].unread_count).toBe(1);
    await rpc('mark_conversation_read',sent.conversation_id,sent.seq);
    const reply=await rpc('send_shelter_message',{shelter_id:shelter,customer_id:ids.adopter,body:'We can arrange a visit.'},crypto.randomUUID()) as Record<string,unknown>;
    expect(reply.sender_side).toBe('shelter'); expect(reply.sender_id).toBe(ids.staff);
    await as('adopter');
    const detail=await rpc('get_conversation',sent.conversation_id) as Record<string,unknown>;
    expect(detail.other_read_seq).toBe(sent.seq); expect(detail.unread_count).toBe(1);
  });
  it('makes message retries idempotent and rejects payload changes', async () => {
    await as('adopter');
    const key=crypto.randomUUID(), payload={shelter_id:'00000000-0000-0000-0000-000000000001',body:'One message'};
    const first=await rpc('send_shelter_message',payload,key);
    expect(await rpc('send_shelter_message',payload,key)).toEqual(first);
    expect((await db.query('select id from public.messages')).rows).toHaveLength(1);
    await expect(rpc('send_shelter_message',{...payload,body:'Changed'},key)).rejects.toThrow(/retry changed/);
  });
  it('does not let an adopter impersonate another customer', async () => {
    await as('adopter');
    await expect(rpc('send_shelter_message',{shelter_id:'00000000-0000-0000-0000-000000000001',customer_id:ids.other,body:'Forged customer'},crypto.randomUUID()))
      .rejects.toThrow(/permission/);
  });
  it('rejects a pet context that belongs to a different shelter', async () => {
    const shelter2=crypto.randomUUID();
    await db.query("insert into public.organizations(id,name) values($1,'Another shelter')",[shelter2]);
    await as('adopter');
    await expect(rpc('send_shelter_message',{shelter_id:shelter2,body:'Wrong destination',context_type:'listing',context_id:listing},crypto.randomUUID()))
      .rejects.toThrow(/does not belong/);
  });
  it('revokes inbox, message, and receipt access when staff membership is removed', async () => {
    await as('adopter');
    const shelter='00000000-0000-0000-0000-000000000001';
    const sent=await rpc('send_shelter_message',{shelter_id:shelter,body:'Private'},crypto.randomUUID()) as Record<string,unknown>;
    await db.exec('reset role');
    await db.query("delete from public.memberships where user_id=$1 and role='staff'",[ids.staff]);
    await as('staff');
    expect((await db.query('select * from public.messages')).rows).toHaveLength(0);
    await expect(rpc('mark_conversation_read',sent.conversation_id,sent.seq)).rejects.toThrow(/not accessible/);
  });
  it('lets an administrator pause customer messaging while history and staff replies remain available', async () => {
    const shelter='00000000-0000-0000-0000-000000000001';
    await as('adopter');
    const sent=await rpc('send_shelter_message',{shelter_id:shelter,body:'Hello'},crypto.randomUUID()) as Record<string,unknown>;
    await as('admin'); await rpc('restrict_conversation',sent.conversation_id,true,'Repeated abusive messages');
    await as('staff');
    await rpc('send_shelter_message',{shelter_id:shelter,customer_id:ids.adopter,body:'Your application updates remain available.'},crypto.randomUUID());
    await as('adopter');
    expect((await rpc('get_conversation_messages',sent.conversation_id) as unknown[])).toHaveLength(3);
    await expect(rpc('send_shelter_message',{shelter_id:shelter,body:'Blocked'},crypto.randomUUID())).rejects.toThrow(/paused/);
  });
  it('paginates message history without repeating messages and keeps read positions monotonic', async () => {
    const shelter='00000000-0000-0000-0000-000000000001';
    await as('adopter');
    const first=await rpc('send_shelter_message',{shelter_id:shelter,body:'First'},crypto.randomUUID()) as Record<string,unknown>;
    const second=await rpc('send_shelter_message',{shelter_id:shelter,body:'Second'},crypto.randomUUID()) as Record<string,unknown>;
    const earlier=await rpc('get_conversation_messages',first.conversation_id,second.seq) as Record<string,unknown>[];
    expect(earlier.map(m=>m.id)).toEqual([first.id]);
    await rpc('mark_conversation_read',first.conversation_id,second.seq);
    await rpc('mark_conversation_read',first.conversation_id,first.seq);
    expect((await db.query<{last_read_seq:number}>('select last_read_seq from public.conversation_reads')).rows[0].last_read_seq).toBe(second.seq);
  });
  it('isolates private animal records and edit commands across shelters', async () => {
    const shelter2 = crypto.randomUUID(), animal2 = crypto.randomUUID(), listing2 = crypto.randomUUID();
    await db.query("insert into public.organizations(id,name) values($1,'Second shelter')", [shelter2]);
    await db.query("insert into public.animals(id,organization_id,name,internal_notes) values($1,$2,'Private cat','Only shelter two')", [animal2,shelter2]);
    await db.query(`insert into public.pet_listings(id,animal_id,name,species,breed,age_group,age_label,size,sex,description,care_requirements)
      values($1,$2,'Private cat','cat','Mix','young','1 year','small','female','A cat currently in private intake.','Daily care and enrichment.')`, [listing2,animal2]);
    await as('staff');
    expect((await db.query<{ id: string }>('select id from public.animals')).rows.map(x => x.id)).toEqual([animal]);
    await expect(rpc('edit_listing',listing2,1,{},'An unauthorized edit')).rejects.toThrow(/this shelter/);
  });
  it('does not let another shelter administrator review an application or list it through the RPC', async () => {
    const application = await apply();
    await db.exec('reset role');
    const shelter2 = crypto.randomUUID();
    await db.query("insert into public.organizations(id,name) values($1,'Other shelter')", [shelter2]);
    await db.query("delete from public.memberships where user_id=$1 and role='staff'", [ids.staff]);
    await db.query("insert into public.memberships(user_id,organization_id,role) values($1,$2,'admin')", [ids.staff,shelter2]);
    await as('staff');
    expect(await rpc('get_applications')).toEqual([]);
    await expect(rpc('start_application_review',application,'Cross shelter review')).rejects.toThrow(/this shelter/);
  });
  it('does not allow an administrator to grant roles at another shelter', async () => {
    const shelter2 = crypto.randomUUID();
    await db.query("insert into public.organizations(id,name) values($1,'Other shelter')", [shelter2]);
    await as('admin');
    await expect(rpc('set_member_role',ids.other,'admin',true,'Grant to another shelter',shelter2)).rejects.toThrow(/this shelter/);
  });
  it('rejects a media actor whose staff membership belongs to a different shelter', async () => {
    const shelter2 = crypto.randomUUID();
    await db.query("insert into public.organizations(id,name) values($1,'Other shelter')", [shelter2]);
    await db.query("delete from public.memberships where user_id=$1 and role='staff'", [ids.staff]);
    await db.query("insert into public.memberships(user_id,organization_id,role) values($1,$2,'staff')", [ids.staff,shelter2]);
    await as('service_role');
    await db.exec('savepoint denied_upload');
    await expect(rpc('authorize_media_upload',ids.staff,listing)).rejects.toThrow(/this shelter/);
    await db.exec('rollback to savepoint denied_upload');
    await expect(rpc('attach_cloudinary_pet_media',ids.staff,listing,`pawlink/pets/${listing}/${crypto.randomUUID()}`,'A pet photo')).rejects.toThrow(/this shelter/);
  });
  it('allows Cloudinary media only for staff of the owning shelter and keeps the RPC service-only', async () => {
    await db.query("update public.pet_listings set status='draft' where id=$1",[listing]);
    await as('staff');
    const publicId=`pawlink/pets/${listing}/${crypto.randomUUID()}`;
    await db.exec('savepoint denied_direct_upload');
    await expect(rpc('attach_cloudinary_pet_media',ids.staff,listing,publicId,'A new pet photo')).rejects.toThrow(/permission denied/);
    await db.exec('rollback to savepoint denied_direct_upload');
    await as('service_role');
    const mediaId=await rpc('attach_cloudinary_pet_media',ids.staff,listing,publicId,'A new pet photo');
    expect((await query(`select path from public.pet_media where id='${mediaId}'`))[0].path).toBe(publicId);
  });
  it('does not expose an unrelated adopter in a global staff directory', async () => {
    await as('staff');
    expect((await db.query('select id from public.profiles where id=$1', [ids.other])).rows).toHaveLength(0);
    await as('adopter');
    await rpc('submit_application',listing,answers,crypto.randomUUID());
    await as('staff');
    expect((await db.query('select id from public.profiles where id=$1', [ids.adopter])).rows).toHaveLength(1);
  });
  it('saves private onboarding drafts, resumes them, and completes with consent', async () => {
    await db.query('delete from public.adopter_profiles where user_id=$1', [ids.adopter]);
    await as('adopter');
    expect(await rpc('get_my_adopter_profile')).toBeNull();
    const draft = { full_name: 'Alex Adopter', age: 16, city: 'Pasig', species: ['cat'],
      pet_ages: ['senior'], pet_sizes: ['small'], onboarding_step: 2, home: {} };
    await rpc('save_my_adopter_profile', draft, false);
    const resumed = await rpc('get_my_adopter_profile') as Record<string, unknown>;
    expect(resumed.onboarding_step).toBe(2);
    expect(resumed.completed_at).toBeNull();
    await rpc('save_my_adopter_profile', { ...draft, consent_version: '2026-11-v1' }, true);
    expect((await rpc('get_my_adopter_profile') as Record<string, unknown>).completed_at).not.toBeNull();
    await as('other');
    expect((await db.query('select * from public.adopter_profiles')).rows).toHaveLength(1);
    expect((await rpc('get_my_adopter_profile') as Record<string, unknown>).user_id).toBe(ids.other);
  });
  it('allows an unverified guest identity to apply after onboarding and preserves its profile snapshot', async () => {
    await db.query('update auth.users set email_confirmed_at=null where id=$1', [ids.other]);
    const id = await apply('other');
    await rpc('save_my_adopter_profile', { full_name: 'Updated Name', age: 30, city: 'New city',
      consent_version:'2026-11-v1' }, true);
    const rows = await query(`select profile_snapshot from public.adoption_applications where id='${id}'`);
    expect(rows[0].profile_snapshot).toMatchObject({ age:25, city:'Test city', full_name:'other' });
  });
  it('requires onboarding before an authenticated identity can apply', async () => {
    await db.query('delete from public.adopter_profiles where user_id=$1', [ids.adopter]);
    await as('adopter');
    await expect(rpc('submit_application',listing,answers,crypto.randomUUID())).rejects.toThrow(/Complete your profile/);
  });
  it('requires consent and valid profile fields before completion', async () => {
    await as('adopter');
    await expect(rpc('save_my_adopter_profile', { full_name: 'Alex', age: 20, city: 'Pasig' }, true))
      .rejects.toThrow(/consent/);
  });
  it('denies profile RPCs to unauthenticated visitors', async () => {
    await as('anon');
    await expect(rpc('save_my_adopter_profile', {}, false)).rejects.toThrow(/permission denied/);
  });
  it('lets a signed-in user update only their own display name', async () => {
    await as('adopter');
    await rpc('update_my_name', 'Christian Nayre');
    const profile = await query(`select full_name from public.profiles where id='${ids.adopter}'`);
    const account = await query(`select raw_user_meta_data from auth.users where id='${ids.adopter}'`);
    expect(profile[0].full_name).toBe('Christian Nayre');
    expect(account[0].raw_user_meta_data).toMatchObject({ full_name: 'Christian Nayre' });
    expect((await query(`select full_name from public.profiles where id='${ids.other}'`))[0].full_name).toBe('other');
  });
  it('rejects anonymous display-name updates', async () => {
    await as('anon');
    await expect(rpc('update_my_name', 'Someone')).rejects.toThrow(/permission denied/);
  });
  it('rejects invalid display-name updates', async () => {
    await as('adopter');
    await expect(rpc('update_my_name', '   ')).rejects.toThrow(/between 1 and 100/);
  });
  it('ignores self-selected privileged registration metadata', async () => {
    const rows = await query(`select role from public.memberships where user_id='${ids.adopter}'`);
    expect(rows).toEqual([{ role: 'adopter' }]);
  });
  it('exposes only approved public fields and hides draft listings', async () => {
    await as('anon');
    const pets = (await db.query('select * from public.get_public_pets()')).rows;
    expect(pets).toHaveLength(1);
    expect(pets[0]).not.toHaveProperty('internal_notes');
    await db.exec('reset role');
    await db.query("update public.pet_listings set status='draft' where id=$1", [listing]);
    await as('anon');
    expect((await db.query('select * from public.get_public_pets()')).rows).toHaveLength(0);
  });
  it('denies public reads of rescue reports and internal animals', async () => {
    await as('anon');
    await expect(db.query('select * from public.rescue_reports')).rejects.toThrow(
      /permission denied/,
    );
  });
  it('prevents direct application status writes', async () => {
    await as('adopter');
    await expect(
      db.query("update public.adoption_applications set status='approved'"),
    ).rejects.toThrow(/permission denied/);
  });
  it('blocks another adopter from reading or withdrawing an application', async () => {
    const id = await apply();
    await as('other');
    expect((await db.query('select * from public.adoption_applications')).rows).toHaveLength(0);
    expect(await rpc('get_applications')).toEqual([]);
    await expect(rpc('withdraw_application', id, 'Trying to withdraw')).rejects.toThrow(
      /not accessible/,
    );
  });
  it('makes retries idempotent and rejects a changed payload', async () => {
    await as('adopter');
    const key = crypto.randomUUID();
    const id = await rpc('submit_application', listing, answers, key);
    expect(await rpc('submit_application', listing, answers, key)).toBe(id);
    await expect(
      rpc('submit_application', listing, { ...answers, home: 'A different home now' }, key),
    ).rejects.toThrow(/different application/);
  });
  it('enforces one active application per adopter and animal', async () => {
    await apply();
    await expect(rpc('submit_application', listing, answers, crypto.randomUUID())).rejects.toThrow(
      /already have an active application/,
    );
  });
  it('rejects illegal state transitions', async () => {
    const id = await apply();
    await as('staff');
    await expect(
      rpc('approve_application', id, 'Looks like a good fit', checklist),
    ).rejects.toThrow(/no longer available/);
  });
  it('requires the human-reviewed checklist', async () => {
    const id = await apply();
    await interview(id);
    await expect(rpc('approve_application', id, 'Interview completed', {})).rejects.toThrow(
      /four human-review/,
    );
  });
  it('reserves atomically and leaves the animal unadopted until handover', async () => {
    const id = await apply();
    await interview(id);
    await rpc('approve_application', id, 'All checklist items reviewed', checklist);
    expect((await query(`select status from public.animals where id='${animal}'`))[0].status).toBe(
      'on_hold',
    );
    expect(await query('select * from public.placements')).toHaveLength(0);
  });
  it('allows only one application to reserve an animal', async () => {
    const first = await apply(),
      second = await apply('other');
    await interview(first);
    await interview(second);
    await rpc('approve_application', first, 'Checklist reviewed', checklist);
    await expect(
      rpc('approve_application', second, 'Checklist reviewed', checklist),
    ).rejects.toThrow(/already holds/);
  });
  it('adopts only after completed placement and closes other applications', async () => {
    const id = await apply();
    await apply('other');
    await interview(id);
    await rpc('approve_application', id, 'Checklist reviewed', checklist);
    await as('adopter');await rpc('acknowledge_adoption_handover',id,adopterHandover);
    await as('staff');await rpc('complete_placement', id, 'Handover completed with adopter',staffHandover);
    expect((await query(`select status from public.animals where id='${animal}'`))[0].status).toBe(
      'adopted',
    );
    expect(await query('select * from public.placements')).toHaveLength(1);
    expect(
      (
        await query(
          `select status from public.adoption_applications where adopter_id='${ids.other}'`,
        )
      )[0].status,
    ).toBe('rejected');
    await as('anon');
    expect((await db.query('select * from public.get_public_pets()')).rows).toHaveLength(0);
  });
  it('releases the reservation when placement fails', async () => {
    const id = await apply();
    await interview(id);
    await rpc('approve_application', id, 'Checklist reviewed', checklist);
    await rpc('fail_placement', id, 'Adopter could not complete placement');
    expect((await query(`select status from public.animals where id='${animal}'`))[0].status).toBe(
      'in_care',
    );
  });
  it('issues one in-app appointment reminder within 24 hours and removes stale reminders', async () => {
    const application = await apply();
    await interview(application);
    const [meeting] = await query(`select id,version from public.adoption_appointments where application_id='${application}'`);
    const run = () => query('select private.issue_appointment_reminders()');
    const reminders = () => query('select * from public.notifications where reminder_appointment_id is not null');
    const move = (interval: string) => query(`update public.adoption_appointments set starts_at=now()+interval '${interval}' where id='${meeting.id}'`);
    await move('23 hours');
    await run();
    expect(await reminders()).toHaveLength(0);
    await as('adopter');
    await rpc('respond_adoption_appointment', meeting.id, meeting.version, 'confirm', '');
    await move('25 hours');
    await run();
    expect(await reminders()).toHaveLength(0);
    await move('24 hours');
    await run();
    await run();
    const notices = await reminders();
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({user_id:ids.adopter, target_id:application, reminder_appointment_id:meeting.id});
    expect(notices[0].body).toContain('Test pet');
    expect(notices[0].body).toContain('Manila time');
    expect(await query(`select id from private.notification_outbox where notification_id='${notices[0].id}'`)).toHaveLength(0);
    await move('-1 hour');
    await run();
    expect(await reminders()).toHaveLength(0);
    await move('1 hour');
    await run();
    expect(await reminders()).toHaveLength(1);
    await as('staff');
    await rpc('finish_adoption_appointment', meeting.id, Number(meeting.version)+1, 'cancelled', 'Shelter cancelled this time.');
    await run();
    expect(await reminders()).toHaveLength(0);
  });

  it('writes an audit entry, history and notification outbox in the business transaction', async () => {
    const id = await apply();
    expect(await query(`select * from public.audit_events where entity_id='${id}'`)).toHaveLength(
      1,
    );
    expect(await query(`select * from public.status_history where entity_id='${id}'`)).toHaveLength(
      1,
    );
    expect(await query('select * from private.notification_outbox')).toHaveLength(3);
    expect(await query(`select * from public.notifications where target_type='application' and target_id='${id}'`)).toHaveLength(3);
  });
  it('keeps guest application updates in-app without queueing email to an unverified address', async () => {
    await db.query('update auth.users set email_confirmed_at=null where id=$1',[ids.adopter]);
    const id=await apply();
    const notifications=await query(`select * from public.notifications where user_id='${ids.adopter}'`);
    expect(notifications).toHaveLength(1);expect(notifications[0]).toMatchObject({target_type:'application',target_id:id});
    expect(await query(`select o.* from private.notification_outbox o join public.notifications n on n.id=o.notification_id where n.user_id='${ids.adopter}'`)).toHaveLength(0);
  });
  it('email failure leaves the application intact and reschedules delivery', async () => {
    const id = await apply();
    await as('service_role');
    const jobs = (
      await db.query<{ id: string; lease_token: string }>(
        'select * from public.claim_notification_jobs()',
      )
    ).rows;
    await rpc(
      'finish_notification_job',
      jobs[0].id,
      jobs[0].lease_token,
      false,
      'Provider unavailable',
    );
    expect(
      (await query(`select status from public.adoption_applications where id='${id}'`))[0].status,
    ).toBe('submitted');
    const outbox = (await query('select * from private.notification_outbox'))[0];
    expect(outbox.delivered_at).toBeNull();
    expect(outbox.attempts).toBe(1);
  });
  it('prevents adopters from claiming email jobs', async () => {
    await as('adopter');
    await expect(rpc('claim_notification_jobs')).rejects.toThrow(/permission denied/);
  });
  it('revokes anonymous execution of workflow commands despite Supabase default grants', async () => {
    await as('anon');
    await expect(
      rpc('approve_application', crypto.randomUUID(), 'Unauthorized attempt', checklist),
    ).rejects.toThrow(/permission denied/);
  });
  it('material listing edits remove public visibility and require reapproval', async () => {
    await as('staff');
    await rpc(
      'edit_listing',
      listing,
      1,
      {
        name: 'New name',
        species: 'dog',
        breed: 'Mix',
        age_group: 'young',
        age_label: '2 years',
        size: 'medium',
        sex: 'male',
        description: 'A new description long enough for validation.',
        temperament: [],
        care_requirements: 'Daily walks and regular care.',
      },
      'Updated the care description',
    );
    await as('anon');
    expect((await db.query('select * from public.get_public_pets()')).rows).toHaveLength(0);
  });
  it('rescue submission is private and idempotent', async () => {
    await as('service_role');
    const data = {
      organization_id: '00000000-0000-0000-0000-000000000001',
      consent: true,
      reporter_name: 'Reporter',
      reporter_contact: 'reporter@example.org',
      description: 'An injured dog is resting by the road.',
      location_details: 'Exact private street address',
      latitude: 14.5,
      longitude: 121,
      urgency: 'urgent',
      idempotency_key: crypto.randomUUID(),
    };
    const id = await rpc('ingest_rescue_report', data, ids.adopter, 'test-ip', 'payload');
    expect(await rpc('ingest_rescue_report', data, ids.adopter, 'test-ip', 'payload')).toBe(id);
    await as('other');
    expect((await db.query('select * from public.rescue_reports')).rows).toHaveLength(0);
    await as('adopter');
    expect((await db.query('select * from public.rescue_reports')).rows).toHaveLength(1);
  });
  it('prevents staff from approving listings', async () => {
    await as('staff');
    await expect(rpc('approve_listing', listing, 'Ready for publication')).rejects.toThrow(
      /permission/,
    );
  });
  it('keeps at least one administrator', async () => {
    await as('admin');
    await expect(
      rpc('set_member_role', ids.admin, 'admin', false, 'Removing admin access'),
    ).rejects.toThrow(/retain an administrator/);
  });
});

describe('shelter staff invitations', () => {
  const shelter = '00000000-0000-0000-0000-000000000001';
  // Each test runs in one transaction; a savepoint keeps it usable after an expected error.
  const fails = async (run: () => Promise<unknown>, message: RegExp) => {
    await db.exec('savepoint expected_error');
    await expect(run()).rejects.toThrow(message);
    await db.exec('rollback to savepoint expected_error');
  };
  const roles = async (user: string, org = shelter) =>
    (await query(`select role from public.memberships where user_id='${user}' and organization_id='${org}' order by role`)).map(r => r.role);

  it('lets a shelter administrator invite staff, and the invitee joins exactly that shelter and role', async () => {
    await as('admin');
    const invite = await rpc('create_shelter_invitation', shelter, 'staff', 'Other@Example.org', 'Weekend coordinator') as Record<string, string>;
    expect(invite.code).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(JSON.stringify(await query('select * from public.shelter_invitations'))).not.toContain(invite.code);
    await as('other');
    const joined = await rpc('accept_shelter_invitation', invite.code.toLowerCase()) as Record<string, string>;
    expect(joined).toMatchObject({ organization_id: shelter, role: 'staff' });
    expect(await roles(ids.other)).toEqual(['adopter', 'staff']);
    expect(await rpc('accept_shelter_invitation', invite.code)).toMatchObject({ role: 'staff' });
    await as('admin');
    const list = await db.query<Record<string, unknown>>('select * from public.get_shelter_invitations($1)', [shelter]);
    expect(list.rows[0]).toMatchObject({ status: 'accepted', accepted_name: 'other' });
    expect(list.rows[0]).not.toHaveProperty('code_hash');
    const members = await db.query<Record<string, unknown>>('select * from public.get_shelter_members($1)', [shelter]);
    expect(members.rows.find(m => m.user_id === ids.other)?.roles).toEqual(['staff']);
  });

  it('rejects codes used by another person, revoked, expired, or bound to another email', async () => {
    await as('admin');
    const used = await rpc('create_shelter_invitation', shelter, 'staff') as Record<string, string>;
    const bound = await rpc('create_shelter_invitation', shelter, 'staff', 'someone@example.org') as Record<string, string>;
    const revoked = await rpc('create_shelter_invitation', shelter, 'admin') as Record<string, string>;
    const expired = await rpc('create_shelter_invitation', shelter, 'staff') as Record<string, string>;
    await rpc('revoke_shelter_invitation', revoked.id);
    await query(`update public.shelter_invitations set expires_at=now()-interval '1 minute' where id='${expired.id}'`);
    await as('other');
    await rpc('accept_shelter_invitation', used.code);
    await fails(() => rpc('accept_shelter_invitation', bound.code), /different email/);
    await as('adopter');
    await fails(() => rpc('accept_shelter_invitation', used.code), /not valid/);
    await fails(() => rpc('accept_shelter_invitation', revoked.code), /not valid/);
    await fails(() => rpc('accept_shelter_invitation', expired.code), /not valid/);
    await fails(() => rpc('accept_shelter_invitation', 'AAAA-BBBB-CCCC'), /not valid/);
    expect(await roles(ids.adopter)).toEqual(['adopter']);
  });

  it('allows only administrators of that shelter to invite, list or revoke', async () => {
    const foreign = crypto.randomUUID();
    await db.query('insert into public.organizations(id,name) values($1,$2)', [foreign, 'Other shelter']);
    await as('staff');
    await fails(() => rpc('create_shelter_invitation', shelter, 'staff'), /permission/);
    await fails(() => db.query('select * from public.get_shelter_invitations($1)', [shelter]), /permission/);
    await as('admin');
    await fails(() => rpc('create_shelter_invitation', foreign, 'staff'), /permission/);
    await fails(() => rpc('create_shelter_invitation', shelter, 'adopter'), /staff or administrator/);
    const invite = await rpc('create_shelter_invitation', shelter, 'staff') as Record<string, string>;
    await as('staff');
    await fails(() => rpc('revoke_shelter_invitation', invite.id), /permission/);
    await as('anon');
    await fails(() => rpc('accept_shelter_invitation', invite.code), /permission denied/);
  });

  it('requires a permanent account to accept, and public signup grants only the adopter role', async () => {
    const guest = crypto.randomUUID();
    await db.query('insert into auth.users(id,is_anonymous) values($1,true)', [guest]);
    expect(await roles(guest)).toEqual(['adopter']);
    await as('admin');
    const invite = await rpc('create_shelter_invitation', shelter, 'admin') as Record<string, string>;
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [guest]);
    await db.exec('set role authenticated');
    await fails(() => rpc('accept_shelter_invitation', invite.code), /Save your account/);
    expect(await roles(guest)).toEqual(['adopter']);
    await db.exec('set role authenticated');
    await fails(() => db.query("insert into public.memberships(user_id,organization_id,role) values($1,$2,'staff')", [guest, shelter]), /permission denied|row-level security/);
  });
});

describe('public health summary and email delivery', () => {
  const shelter = '00000000-0000-0000-0000-000000000001';
  const fails = async (run: () => Promise<unknown>, message: RegExp) => {
    await db.exec('savepoint expected_error');
    await expect(run()).rejects.toThrow(message);
    await db.exec('rollback to savepoint expected_error');
  };
  const base = { organization_id: shelter, name: 'Health pet', species: 'cat', breed: 'Mixed', age_group: 'adult', age_label: 'About 4 years',
    size: 'small', sex: 'female', description: 'A gentle cat who enjoys quiet company.', care_requirements: 'Indoor home and routine care.', temperament: [] };
  // Review requires a photo; add one directly, then return to the staff role.
  const photo = async (id: string) => {
    await db.exec('reset role');
    await db.query("insert into public.pet_media(listing_id,path,alt_text,position) values($1,$2,'A test cat',0)", [id, `${id}/test.jpg`]);
    await as('staff');
  };

  it('publishes the chosen health facts and never the private medical notes', async () => {
    await as('staff');
    const id = String(await rpc('create_animal_and_listing', { ...base, vaccination_status: 'up_to_date', spay_neuter_status: 'done',
      microchipped: 'yes', health_summary: 'Healthy at intake; vaccinations and spay complete.', health_checked_on: '2026-11-01',
      medical_notes: 'PRIVATE: dental follow-up booked.' }));
    await photo(id);
    await rpc('submit_listing_for_review', id, 'Ready for review');
    await as('admin');
    await rpc('approve_listing', id, 'Checked and approved');
    await as('anon');
    const pet = (await db.query<Record<string, unknown>>('select * from public.get_public_pets(p_id => $1)', [id])).rows[0];
    expect(pet).toMatchObject({ vaccination_status: 'up_to_date', spay_neuter_status: 'done', microchipped: 'yes',
      health_summary: 'Healthy at intake; vaccinations and spay complete.' });
    expect(String(pet.health_checked_on)).toMatch(/2026-11-01|Nov 01 2026/);
    expect(JSON.stringify(pet)).not.toMatch(/PRIVATE|dental/);
  });

  it('defaults to unknown, rejects invalid values, and sends health edits back to review', async () => {
    await as('staff');
    const id = String(await rpc('create_animal_and_listing', base));
    expect((await query(`select vaccination_status, microchipped, health_summary from public.pet_listings where id='${id}'`))[0])
      .toEqual({ vaccination_status: 'unknown', microchipped: 'unknown', health_summary: '' });
    await as('staff');
    await fails(() => rpc('edit_listing', id, 1, { ...base, vaccination_status: 'maybe' }, 'Update health'), /vaccination status/);
    await fails(() => rpc('edit_listing', id, 1, { ...base, health_checked_on: '2999-01-01' }, 'Update health'), /cannot be in the future/);
    await fails(() => rpc('edit_listing', id, 1, { ...base, health_summary: 'x'.repeat(601) }, 'Update health'), /under 600/);
    await photo(id);
    await rpc('submit_listing_for_review', id, 'Ready for review');
    await as('admin');
    await rpc('approve_listing', id, 'Approved');
    await as('staff');
    await rpc('edit_listing', id, 3, { ...base, microchipped: 'yes' }, 'Microchip fitted');
    expect((await query(`select status, microchipped from public.pet_listings where id='${id}'`))[0])
      .toEqual({ status: 'draft', microchipped: 'yes' });
  });

  it('does not email a recipient whose address is no longer verified when the job is claimed', async () => {
    const id = await apply();
    const queued = await query(`select o.id from private.notification_outbox o join public.notifications n on n.id=o.notification_id where n.user_id='${ids.adopter}'`);
    expect(queued.length).toBeGreaterThan(0);
    await db.query('update auth.users set email_confirmed_at=null where id=$1', [ids.adopter]);
    await as('service_role');
    const jobs = (await db.query<{ recipient: string }>('select * from public.claim_notification_jobs()')).rows;
    expect(jobs.some(j => j.recipient === 'adopter@example.org')).toBe(false);
    const closed = await query(`select o.failed_at, o.last_error from private.notification_outbox o join public.notifications n on n.id=o.notification_id where n.user_id='${ids.adopter}'`);
    expect(closed.every(r => r.failed_at && r.last_error === 'Recipient email is no longer verified.')).toBe(true);
    expect((await query(`select * from public.notifications where user_id='${ids.adopter}' and target_id='${id}'`)).length).toBeGreaterThan(0);
  });
});
