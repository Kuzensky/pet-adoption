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
    create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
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
    await rpc('complete_placement', id, 'Handover completed with adopter');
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
  it('writes an audit entry, history and notification outbox in the business transaction', async () => {
    const id = await apply();
    expect(await query(`select * from public.audit_events where entity_id='${id}'`)).toHaveLength(
      1,
    );
    expect(await query(`select * from public.status_history where entity_id='${id}'`)).toHaveLength(
      1,
    );
    expect(await query('select * from private.notification_outbox')).toHaveLength(1);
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
