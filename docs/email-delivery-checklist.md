# Email delivery checklist

PawLink queues email only for notifications sent to confirmed, non-guest email
accounts. The `notification-worker` sends through Resend and retries failures
with backoff (up to eight attempts). The worker is not scheduled yet. Five
messages from September to November 2026 are pending, so choose their outcome
before enabling delivery.

## Before enabling delivery

1. Verify a sending domain in Resend and choose the From address, such as
   `PawLink <updates@your-domain>`.
2. Export the Resend key and verified From address in your local shell as
   `RESEND_API_KEY` and `EMAIL_FROM`.
3. Decide whether the five existing messages should be sent or skipped. The
   setup command requires that choice explicitly:

   ```sh
   npm run setup:notifications -- --backlog=send
   # or
   npm run setup:notifications -- --backlog=skip
   ```

   `send` leaves pending messages eligible for delivery. `skip` marks all
   currently pending messages failed before the worker is scheduled. This
   cannot be undone by the setup command.

The script creates a worker secret, sets the Resend and worker secrets for the
linked Supabase project, stores the worker secret in Vault, enables `pg_cron`
and `pg_net`, and schedules the worker every five minutes. It removes its
temporary secret files. Confirm `supabase/.temp/project-ref` is the intended
project before running it. Never put provider credentials in `EXPO_PUBLIC_*`.

## Verify delivery

After the first run, inspect the latest `net._http_response` rows and the
`private.notification_outbox` counts in Supabase SQL Editor. A worker `503`
means a required secret is missing; queued jobs remain available for retry.
The worker rejects calls without its secret. A rolled-back live claim previously
confirmed that queued jobs were addressed only to verified, non-guest accounts;
no email was sent during that check.

To stop delivery, unschedule `pawlink-notification-delivery` with
`select cron.unschedule('pawlink-notification-delivery');`.

## Auth emails

Verification and password recovery emails are separate from notification
delivery. Configure production SMTP in Supabase Authentication settings; the
default sender has provider restrictions. Use the account checklist to test
email confirmation and callback redirects with your own inbox.
