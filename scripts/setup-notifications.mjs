import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const backlogChoice = process.argv.slice(2).find((arg) => arg.startsWith('--backlog='))?.split('=')[1];
if (!['send', 'skip'].includes(backlogChoice)) {
  console.error(
    'Choose what happens to queued email before enabling delivery: --backlog=send or --backlog=skip. ' +
      'The choice applies to every currently pending notification email.',
  );
  process.exit(1);
}
const provider = process.env.EMAIL_PROVIDER || 'resend';
if (!['resend', 'brevo'].includes(provider)) throw new Error('Choose resend or brevo for delivery.');
const keyName = provider === 'brevo' ? 'BREVO_API_KEY' : 'RESEND_API_KEY';
if (!process.env[keyName] || !process.env.EMAIL_FROM) {
  console.error(
    `Set ${keyName} and EMAIL_FROM before running this command.`,
  );
  process.exit(1);
}
const project = readFileSync('supabase/.temp/project-ref', 'utf8').trim();
if (!/^[a-z]{20}$/.test(project)) throw new Error('Link the intended Supabase project first.');
const cliVersion = execFileSync('supabase', ['--version'], { encoding: 'utf8' }).trim();
const modernCli = Number.parseInt(cliVersion, 10) >= 3;
const secretTarget = modernCli ? [`--remote=${project}`, '--yes'] : ['--project-ref', project];
const databaseTarget = modernCli ? [`--remote=${project}`, '--yes'] : ['--linked'];
const secret = randomBytes(32).toString('hex');
const dir = mkdtempSync(join(tmpdir(), 'pawlink-delivery-'));
try {
  const envFile = join(dir, 'secrets.env');
  const values = {
    NOTIFICATION_WORKER_SECRET: secret,
    [keyName]: process.env[keyName],
    EMAIL_FROM: process.env.EMAIL_FROM,
    EMAIL_PROVIDER: provider,
  };
  for (const value of Object.values(values))
    if (/[\r\n]/.test(value)) throw new Error('Environment values must not contain newlines.');
  writeFileSync(
    envFile,
    Object.entries(values)
      .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
      .join('\n'),
    { mode: 0o600 },
  );
  execFileSync('supabase', ['secrets', 'set', ...secretTarget, '--env-file', envFile], {
    stdio: 'pipe',
  });
  if (backlogChoice === 'skip') {
    const backlogFile = join(dir, 'skip-backlog.sql');
    writeFileSync(
      backlogFile,
      `update private.notification_outbox
       set failed_at = now(), last_error = 'Skipped backlog before email delivery was enabled'
       where delivered_at is null and failed_at is null;`,
      { mode: 0o600 },
    );
    execFileSync('supabase', ['db', 'query', ...databaseTarget, '--file', backlogFile], { stdio: 'pipe' });
  }
  const file = join(dir, 'schedule.sql');
  writeFileSync(
    file,
    `create extension if not exists pg_cron; create extension if not exists pg_net with schema extensions;
    do $setup$ declare existing uuid; begin
      select id into existing from vault.secrets where name='pawlink_notification_worker';
      if existing is null then perform vault.create_secret('${secret}','pawlink_notification_worker');
      else perform vault.update_secret(existing,'${secret}'); end if;
    end $setup$;
    select cron.schedule('pawlink-notification-delivery','*/5 * * * *',$job$
      select net.http_post(url:='https://${project}.supabase.co/functions/v1/notification-worker',
        headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='pawlink_notification_worker')),
        body:='{}'::jsonb,timeout_milliseconds:=10000);
    $job$);`,
    { mode: 0o600 },
  );
  execFileSync('supabase', ['db', 'query', ...databaseTarget, '--file', file], { stdio: 'pipe' });
  console.log(
    `Email provider configured. The outbox worker runs every five minutes; existing pending email was set to ${backlogChoice === 'send' ? 'send' : 'skip'}.`,
  );
} finally {
  rmSync(dir, { recursive: true, force: true });
}
