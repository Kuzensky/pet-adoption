import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const email = process.argv[2]?.trim();
if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error('Usage: npm run admin:bootstrap -- verified-owner@example.org');
  process.exit(1);
}
const literal = email.replaceAll("'", "''");
const dir = mkdtempSync(join(tmpdir(), 'kindred-admin-'));
try {
  const file = join(dir, 'bootstrap.sql');
  writeFileSync(
    file,
    `begin; do $bootstrap$ declare owner_id uuid; begin
    perform pg_advisory_xact_lock(hashtextextended('membership-admin-change',0));
    if exists(select 1 from public.memberships where role='admin') then raise exception 'An administrator already exists. Use the dashboard to manage further access.'; end if;
    select id into owner_id from auth.users where lower(email)=lower('${literal}') and email_confirmed_at is not null;
    if owner_id is null then raise exception 'Register and verify this email in the app first.'; end if;
    insert into public.memberships(user_id,role,approved_by) values(owner_id,'admin',owner_id);
    insert into public.audit_events(actor_id,action,entity_type,entity_id) values(owner_id,'initial_admin_bootstrap','user',owner_id);
  end $bootstrap$; commit;`,
    { mode: 0o600 },
  );
  execFileSync('supabase', ['db', 'query', '--linked', '--file', file], { stdio: 'inherit' });
  console.log('First administrator granted. Sign out and sign in to load the dashboard.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
