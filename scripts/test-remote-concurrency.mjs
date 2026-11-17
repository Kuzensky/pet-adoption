// Opt-in test against the linked project. All fixtures remain private and are
// removed in finally; no passwords are set and no external emails are sent.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
const exec = promisify(execFile);
const dir = await mkdtemp(join(tmpdir(), 'pawlink-concurrency-'));
const id = Object.fromEntries(
  ['shelter', 'staff', 'a', 'b', 'animal', 'listing', 'appA', 'appB', 'dupA', 'dupB'].map((k) => [
    k,
    randomUUID(),
  ]),
);
const ids = Object.values(id)
  .map((v) => `'${v}'`)
  .join(',');
let sequence = 0;
async function sql(source) {
  if (process.env.SUPABASE_ACCESS_TOKEN) {
    const project = (await readFile('supabase/.temp/project-ref', 'utf8')).trim();
    const response = await fetch(`https://api.supabase.com/v1/projects/${project}/database/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: source }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error(await response.text());
    return { rows: await response.json() };
  }
  const file = join(dir, `${sequence++}.sql`);
  await writeFile(file, source);
  try {
    const { stdout } = await exec('supabase', ['db', 'query', '--linked', '--file', file], {
      maxBuffer: 1024 * 1024,
    });
    return JSON.parse(stdout);
  } catch (error) {
    throw new Error(`${error.message}\n${error.stdout ?? ''}`);
  }
}
const project = (await readFile('supabase/.temp/project-ref', 'utf8')).trim();
const env = await readFile('.env.local', 'utf8');
assert(
  env.includes(`https://${project}.supabase.co`),
  'Linked project must match the application environment.',
);
try {
  await sql(`begin;
    insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data) values
      ('${id.staff}','test-${id.staff}@example.invalid',now(),'{"full_name":"Concurrency test staff"}'),
      ('${id.a}','test-${id.a}@example.invalid',now(),'{"full_name":"Concurrency test adopter"}'),
      ('${id.b}','test-${id.b}@example.invalid',now(),'{"full_name":"Concurrency test adopter"}');
    insert into public.organizations(id,name) values('${id.shelter}','Private concurrency verification');
    insert into public.memberships(user_id,organization_id,role) values('${id.staff}','${id.shelter}','staff');
    insert into public.animals(id,name,organization_id) values('${id.animal}','Private concurrency test','${id.shelter}');
    insert into public.pet_listings(id,animal_id,name,species,breed,age_group,age_label,size,sex,description,care_requirements)
      values('${id.listing}','${id.animal}','Private concurrency test','dog','Mix','adult','3 years','medium','unknown','Private test fixture that is never published.','Private test fixture care needs.');
    insert into public.adoption_applications(id,animal_id,listing_id,adopter_id,status,answers,idempotency_key) values
      ('${id.appA}','${id.animal}','${id.listing}','${id.a}','interview','{}',gen_random_uuid()),
      ('${id.appB}','${id.animal}','${id.listing}','${id.b}','interview','{}',gen_random_uuid());
    commit;`);
  const approve = (
    app,
  ) => `begin; set local role authenticated; select set_config('request.jwt.claim.sub','${id.staff}',true);
    select public.approve_application('${app}','Concurrency test approval','{"home_reviewed":true,"care_discussed":true,"consent_confirmed":true,"interview_completed":true}');
    select pg_sleep(1); commit;`;
  const approvals = await Promise.allSettled([sql(approve(id.appA)), sql(approve(id.appB))]);
  assert.equal(
    approvals.filter((r) => r.status === 'fulfilled').length,
    1,
    'Exactly one simultaneous approval succeeds',
  );
  assert.match(
    approvals.find((r) => r.status === 'rejected').reason.message,
    /already holds|PT409/,
  );
  const reservation = await sql(
    `select count(*)::integer as holds from public.adoption_applications where animal_id='${id.animal}' and status='approved'`,
  );
  assert.equal(reservation.rows[0].holds, 1);
  console.log('PASS: concurrent approvals produce exactly one reservation.');
  await sql(
    `update public.adoption_applications set status='withdrawn' where animal_id='${id.animal}'; update public.animals set status='in_care' where id='${id.animal}';`,
  );
  const duplicate = (
    app,
  ) => `begin; insert into public.adoption_applications(id,animal_id,listing_id,adopter_id,answers,idempotency_key)
    values('${app}','${id.animal}','${id.listing}','${id.a}','{}',gen_random_uuid()); select pg_sleep(1); commit;`;
  const duplicates = await Promise.allSettled([sql(duplicate(id.dupA)), sql(duplicate(id.dupB))]);
  assert.equal(
    duplicates.filter((r) => r.status === 'fulfilled').length,
    1,
    'Exactly one simultaneous duplicate insert succeeds',
  );
  assert.match(
    duplicates.find((r) => r.status === 'rejected').reason.message,
    /one_active_application_per_adopter_animal|duplicate key/,
  );
  console.log('PASS: concurrent duplicate applications are rejected by the database index.');
} finally {
  await sql(`begin;
    delete from private.notification_outbox where notification_id in(select id from public.notifications where user_id in(${ids}));
    delete from public.notifications where user_id in(${ids});
    delete from public.audit_events where actor_id in(${ids}) or entity_id in(${ids});
    delete from public.status_history where actor_id in(${ids}) or entity_id in(${ids});
    delete from public.conversation_reads where conversation_id in(select id from public.conversations where organization_id='${id.shelter}');
    delete from public.messages where conversation_id in(select id from public.conversations where organization_id='${id.shelter}');
    delete from public.conversations where organization_id='${id.shelter}';
    delete from public.adoption_applications where animal_id='${id.animal}';
    delete from public.pet_listings where id='${id.listing}';
    delete from public.animals where id='${id.animal}';
    delete from public.memberships where user_id in(${ids});
    delete from public.profiles where id in(${ids});
    delete from auth.users where id in(${ids});
    delete from public.organizations where id='${id.shelter}'; commit;`);
  await rm(dir, { recursive: true, force: true });
  console.log('Private test fixtures removed.');
}
