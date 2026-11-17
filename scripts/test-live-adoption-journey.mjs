// Opt-in hosted verification. The initial guest submission runs with the guest's
// authenticated DB claims inside the fixture transaction; the listing is hidden
// before commit, so it never enters the public catalog. All later actions use
// separate real Auth/REST clients. No emails or provider messages are sent.
import assert from 'node:assert/strict';
import { loadEnvFile } from 'node:process';
import { randomUUID } from 'node:crypto';
import { readFile, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createClient } from '@supabase/supabase-js';
loadEnvFile('.env.local');
const project = (await readFile('supabase/.temp/project-ref', 'utf8')).trim();
const url = process.env.EXPO_PUBLIC_SUPABASE_URL,
  key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert.equal(url, `https://${project}.supabase.co`);
assert(key);
const ids = {
  shelter: randomUUID(),
  foreignShelter: randomUUID(),
  animal: randomUUID(),
  listing: randomUUID(),
  submission: randomUUID(),
};
const actors = [],
  clients = [],
  directory = await mkdtemp(join(tmpdir(), 'pawlink-adoption-check-'));
let sequence = 0;
const exec = promisify(execFile);
async function sql(query) {
  if (process.env.SUPABASE_ACCESS_TOKEN) {
    const response = await fetch(`https://api.supabase.com/v1/projects/${project}/database/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok)
      throw new Error(`Fixture SQL failed: ${response.status} ${await response.text()}`);
    return response.json();
  }
  const file = join(directory, `${sequence++}.sql`);
  await writeFile(file, query, { mode: 0o600 });
  const { stdout } = await exec(
    'supabase',
    ['db', 'query', '--linked', '--file', file, '--output-format', 'json'],
    { timeout: 120000 },
  );
  return JSON.parse(stdout).rows;
}
async function rpc(client, name, args) {
  const result = await client.rpc(name, args);
  if (result.error) throw new Error(`${name}: ${result.error.message}`);
  return result.data;
}
async function actor(name) {
  const c = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  clients.push(c);
  const { data, error } = await c.auth.signInAnonymously();
  if (error) throw error;
  actors.push(data.user.id);
  await writeFile(join(directory, 'test-identities.json'), JSON.stringify(actors), { mode: 0o600 });
  await rpc(c, 'save_my_adopter_profile', {
    p_data: {
      full_name: name,
      age: 25,
      city: 'Verification city',
      contact: '09000000000',
      species: ['cat'],
      pet_ages: ['adult'],
      pet_sizes: ['small'],
      home: {},
      onboarding_step: 4,
      consent_version: '2026-11-v1',
    },
    p_complete: true,
  });
  return { c, id: data.user.id, session: data.session };
}
const answers = {
  home: 'A quiet apartment with room for enrichment.',
  experience: 'I have cared for cats and will discuss any needs.',
  care_plan: 'Daily feeding and play with regular veterinary care.',
  contact: '09000000000',
  consent: true,
};
const approval = {
  home_reviewed: true,
  care_discussed: true,
  consent_confirmed: true,
  interview_completed: true,
};
const adopterAck = { care_received: true, support_understood: true, ready_for_handover: true };
const staffAck = {
  identity_checked: true,
  care_discussed: true,
  records_shared: true,
  adopter_acknowledged: true,
};
try {
  const guest = await actor('Adoption verification guest'),
    staff = await actor('Adoption verification staff'),
    foreign = await actor('Other shelter verification staff');
  await sql(`begin;
    insert into public.organizations(id,name) values('${ids.shelter}','Adoption verification shelter'),('${ids.foreignShelter}','Other verification shelter');
    insert into public.memberships(user_id,organization_id,role) values('${staff.id}','${ids.shelter}','staff'),('${foreign.id}','${ids.foreignShelter}','staff');
    insert into public.animals(id,organization_id,name) values('${ids.animal}','${ids.shelter}','Private adoption verification');
    insert into public.pet_listings(id,animal_id,name,species,breed,age_group,age_label,size,sex,description,care_requirements,status)
      values('${ids.listing}','${ids.animal}','Private adoption verification','cat','Mix','adult','3 years','small','unknown','Private test fixture that is never publicly visible.','Daily feeding, enrichment, and veterinary care.','published');
    set local role authenticated;
    select set_config('request.jwt.claim.sub','${guest.id}',true);
    select public.save_application_draft('${ids.listing}','{"home":"A partial draft"}'::jsonb);
    select public.set_saved_pet('${ids.listing}',true);
    select public.submit_application('${ids.listing}','${JSON.stringify(answers)}'::jsonb,'${ids.submission}');
    reset role;
    update public.pet_listings set status='draft' where id='${ids.listing}';
    commit;`);
  const applications = await rpc(guest.c, 'get_applications', {});
  const app = applications.find((a) => a.listing_id === ids.listing);
  assert(app);
  assert.equal(
    await rpc(guest.c, 'submit_application', {
      p_listing_id: ids.listing,
      p_answers: answers,
      p_idempotency_key: ids.submission,
    }),
    app.id,
  );
  assert.equal((await rpc(guest.c, 'get_application_drafts', {})).length, 0);
  assert.equal(
    (await rpc(guest.c, 'get_saved_pets', {}))[0].pet.name,
    'Private adoption verification',
  );
  const restored = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  clients.push(restored);
  const restoredSession = await restored.auth.setSession(guest.session);
  assert.ifError(restoredSession.error);
  assert.equal(
    (await rpc(restored, 'get_adoption_journey', { p_application: app.id })).application.status,
    'submitted',
  );
  assert((await foreign.c.rpc('get_adoption_journey', { p_application: app.id })).error);
  console.log(
    'PASS: guest submission snapshot, retry, draft removal, saved-pet identity, restart, and shelter isolation.',
  );

  await rpc(staff.c, 'start_application_review', {
    p_id: app.id,
    p_reason: 'Reviewing the submitted information.',
  });
  const proposal = {
    p_application: app.id,
    p_kind: 'meet_pet',
    p_starts_at: new Date(Date.now() + 86400000).toISOString(),
    p_details: 'Meet at the shelter reception for a care discussion.',
    p_key: randomUUID(),
  };
  const first = await rpc(staff.c, 'propose_adoption_appointment', proposal);
  assert.equal((await rpc(staff.c, 'propose_adoption_appointment', proposal)).id, first.id);
  await rpc(guest.c, 'respond_adoption_appointment', {
    p_id: first.id,
    p_version: 1,
    p_response: 'request_reschedule',
    p_note: 'Please offer a time on another day.',
  });
  const second = await rpc(staff.c, 'propose_adoption_appointment', {
    ...proposal,
    p_key: randomUUID(),
    p_starts_at: new Date(Date.now() + 172800000).toISOString(),
  });
  await rpc(guest.c, 'respond_adoption_appointment', {
    p_id: second.id,
    p_version: 1,
    p_response: 'confirm',
  });
  await rpc(staff.c, 'finish_adoption_appointment', {
    p_id: second.id,
    p_version: 2,
    p_action: 'completed',
    p_note: 'Met the adopter and discussed care.',
  });
  assert.equal(
    (await rpc(guest.c, 'get_adoption_journey', { p_application: app.id })).application.status,
    'interview',
  );
  console.log(
    'PASS: proposal retry, reschedule, confirmation, and meeting completion remain separate from adoption approval.',
  );

  await rpc(staff.c, 'approve_application', {
    p_id: app.id,
    p_reason: 'Human review checklist completed.',
    p_checklist: approval,
  });
  assert(
    (
      await staff.c.rpc('complete_placement', {
        p_id: app.id,
        p_reason: 'Handover completed.',
        p_acknowledgments: staffAck,
      })
    ).error,
  );
  await rpc(guest.c, 'acknowledge_adoption_handover', {
    p_application: app.id,
    p_acknowledgments: adopterAck,
  });
  await rpc(staff.c, 'complete_placement', {
    p_id: app.id,
    p_reason: 'Identity, care, records, and handover confirmed.',
    p_acknowledgments: staffAck,
  });
  const completed = await rpc(guest.c, 'get_adoption_journey', { p_application: app.id });
  assert.equal(completed.application.status, 'placement_completed');
  assert.deepEqual(
    completed.follow_ups.map((f) => f.day_number),
    [7, 30],
  );
  assert(completed.handover.completed_at);
  assert.equal((await rpc(guest.c, 'get_saved_pets', {}))[0].pet.availability, 'adopted');
  console.log(
    'PASS: both sides acknowledge handover, adoption completes explicitly, and 7/30-day aftercare is scheduled.',
  );

  const follow = completed.follow_ups[0];
  await sql(
    `update public.adoption_follow_ups set due_at=now()-interval '1 day' where id='${follow.id}' and application_id='${app.id}';`,
  );
  await rpc(guest.c, 'submit_adoption_follow_up', {
    p_id: follow.id,
    p_version: 1,
    p_update: 'Settling in well, but I would appreciate feeding advice.',
    p_needs_help: true,
  });
  await rpc(staff.c, 'review_adoption_follow_up', {
    p_id: follow.id,
    p_version: 2,
    p_response: 'We will discuss a feeding routine in our shelter conversation.',
  });
  const reviewed = await rpc(guest.c, 'get_adoption_journey', { p_application: app.id });
  assert(reviewed.follow_ups[0].reviewed_at);
  assert(reviewed.follow_ups[0].response_message.includes('feeding routine'));
  const noticeResult = await guest.c.from('notifications').select('title,target_type,target_id');
  assert.ifError(noticeResult.error);
  const applicationNotices = noticeResult.data.filter(
    (n) => n.title === 'Application update' || n.title === 'Application received',
  );
  assert(applicationNotices.length >= 3);
  assert(
    applicationNotices.every((n) => n.target_type === 'application' && n.target_id === app.id),
  );
  const thread = await rpc(guest.c, 'find_shelter_conversation', { p_shelter: ids.shelter });
  const messages = await rpc(guest.c, 'get_conversation_messages', { p_id: thread.id });
  assert(
    messages.some(
      (m) =>
        m.sender_side === 'system' &&
        m.context_type === 'appointment' &&
        m.context_application_id === app.id,
    ),
  );
  await rpc(staff.c, 'send_shelter_message', {
    p_payload: {
      shelter_id: ids.shelter,
      customer_id: guest.id,
      context_type: 'application',
      context_id: app.id,
      body: 'Our shelter team is here to support your adoption.',
    },
    p_key: randomUUID(),
  });
  assert(
    (await rpc(guest.c, 'get_conversation_messages', { p_id: thread.id })).some(
      (m) => m.sender_side === 'shelter',
    ),
  );
  await sql(
    `delete from public.memberships where user_id='${staff.id}' and organization_id='${ids.shelter}';`,
  );
  assert((await staff.c.rpc('get_adoption_journey', { p_application: app.id })).error);
  console.log(
    'PASS: due check-in, shelter response, factual conversation cards, actual staff reply, and membership revocation.',
  );
} finally {
  await Promise.all(clients.map((c) => c.removeAllChannels()));
  if (actors.length) {
    const users = actors.map((id) => `'${id}'`).join(',');
    await sql(`begin;
      delete from private.notification_outbox where notification_id in(select id from public.notifications where user_id in(${users}));
      delete from public.notifications where user_id in(${users});
      delete from public.conversation_reports where conversation_id in(select id from public.conversations where organization_id='${ids.shelter}');
      delete from public.conversation_reads where conversation_id in(select id from public.conversations where organization_id='${ids.shelter}');
      delete from public.messages where conversation_id in(select id from public.conversations where organization_id='${ids.shelter}');
      delete from public.conversations where organization_id='${ids.shelter}';
      delete from public.adoption_follow_ups where organization_id='${ids.shelter}';
      delete from public.adoption_appointments where organization_id='${ids.shelter}';
      delete from public.handover_acknowledgments where organization_id='${ids.shelter}';
      delete from public.placements where animal_id='${ids.animal}';
      delete from public.application_drafts where listing_id='${ids.listing}';
      delete from public.saved_pets where listing_id='${ids.listing}';
      delete from public.audit_events where actor_id in(${users});
      delete from public.status_history where actor_id in(${users});
      delete from public.adoption_applications where animal_id='${ids.animal}';
      delete from public.pet_listings where id='${ids.listing}';
      delete from public.animals where id='${ids.animal}';
      delete from public.memberships where user_id in(${users});
      delete from auth.users where id in(${users});
      delete from public.organizations where id in('${ids.shelter}','${ids.foreignShelter}');commit;`);
    console.log('Temporary adoption fixtures removed.');
  }
  await rm(directory, { recursive: true, force: true });
}
