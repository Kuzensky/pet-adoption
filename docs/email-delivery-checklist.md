# Email delivery checklist

PawLink queues an email only for an in-app notification whose recipient has a
**confirmed, non-guest email address**. Guests and unconfirmed accounts get the
in-app notification only. The `notification-worker` Edge Function sends queued
emails through Resend and retries failures with backoff (up to 8 attempts).

## What is already verified

- Queueing happens in the same transaction as the business change, and only for
  confirmed addresses (database tests "writes an audit entry, history and
  notification outbox…" and "keeps guest application updates in-app…").
- The deployed worker rejects calls without its secret (HTTP 401).
- Against live data, a rolled-back claim returned the 5 queued jobs, all
  addressed to confirmed, non-guest accounts (2 recipients). Nothing was sent.
- Migration `20261118023210_public_health_and_delivery_recheck` (written, not yet
  applied) also re-checks the recipient when a job is claimed, so an address
  that lost its confirmation after queueing is never emailed.

## What is not running yet

Nothing calls the worker: `pg_cron` and `pg_net` are not enabled and no schedule
exists. **5 emails from September to November 2026 are waiting.** Once the
schedule starts they will be sent, so decide first whether those older messages
should still go out.

## Steps (owner)

1. **Choose a sender.** Verify a sending domain in Resend and pick the From
   address, for example `PawLink <updates@your-domain>`.
2. **Set Edge Function secrets** (Dashboard › Edge Functions › Secrets):
   - `NOTIFICATION_WORKER_SECRET`: a long random value.
   - `RESEND_API_KEY`: from Resend.
   - `EMAIL_FROM`: the verified From address.
   - For a dry run first, set `EMAIL_PROVIDER=console` instead. The worker then
     logs each job and marks it delivered without emailing anyone, so only use
     it if you are happy to drop the waiting messages.
3. **Optional: skip the old backlog.** In the SQL editor:
   ```sql
   update private.notification_outbox
     set failed_at = now(), last_error = 'Skipped backlog before email went live'
   where delivered_at is null and failed_at is null;
   ```
4. **Enable the scheduler** (Dashboard › Database › Extensions): `pg_cron` and
   `pg_net`.
5. **Store the worker secret in Vault and schedule the worker** (SQL editor):
   ```sql
   select vault.create_secret('https://ibomiptdfnoaccbwptfk.supabase.co', 'project_url');
   select vault.create_secret('<the NOTIFICATION_WORKER_SECRET value>', 'notification_worker_secret');

   select cron.schedule(
     'pawlink-notification-worker',
     '* * * * *',
     $$
     select net.http_post(
       url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url')
              || '/functions/v1/notification-worker',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets
                                        where name = 'notification_worker_secret')),
       body := '{}'::jsonb
     );
     $$
   );
   ```
6. **Check it.** After a minute:
   ```sql
   select status_code, content from net._http_response order by created desc limit 3;
   select count(*) filter (where delivered_at is not null) delivered,
          count(*) filter (where failed_at is not null) failed,
          count(*) filter (where delivered_at is null and failed_at is null) pending
   from private.notification_outbox;
   ```
   A `503` response means a secret is missing; queued messages are kept.

To stop sending: `select cron.unschedule('pawlink-notification-worker');`
