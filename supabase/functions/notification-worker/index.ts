import { admin, json } from '../_shared/http.ts';

Deno.serve(async req => {
  const secret = Deno.env.get('NOTIFICATION_WORKER_SECRET');
  if (!secret || req.headers.get('Authorization') !== `Bearer ${secret}`) return json({ error: 'Unauthorized' }, 401);
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  const provider = Deno.env.get('EMAIL_PROVIDER') || 'resend';
  const key = Deno.env.get(provider === 'brevo' ? 'BREVO_API_KEY' : 'RESEND_API_KEY');
  const from = Deno.env.get('EMAIL_FROM');
  const consoleMode = provider === 'console';
  if (!consoleMode && (!key || !from)) return json({ error: 'Email provider is not configured; queued messages are retained.' }, 503);
  const db = admin();
  const { data: jobs, error } = await db.rpc('claim_notification_jobs', { p_limit: 20 });
  if (error) return json({ error: 'Could not claim messages.' }, 500);
  let delivered = 0;
  for (const job of jobs ?? []) {
    try {
      if (consoleMode) console.info(JSON.stringify({ event: 'development_email', job_id: job.id, title: job.title }));
      else if (provider === 'brevo') {
        const address = from!.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
        const response = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: { 'api-key': key!, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sender: { name: address?.[1] || 'PawLink', email: address?.[2] || from },
            to: [{ email: job.recipient }],
            subject: job.title,
            textContent: job.body,
            headers: { idempotencyKey: job.id },
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          const alreadySent = error.code === 'duplicate_parameter' && /idempotency/i.test(error.message);
          if (!alreadySent) throw new Error(`Brevo returned ${response.status}`);
        }
      } else {
        const response = await fetch('https://api.resend.com/emails', {
          method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': job.id },
          body: JSON.stringify({ from, to: [job.recipient], subject: job.title, text: job.body }), signal: AbortSignal.timeout(15000),
        });
        if (!response.ok) throw new Error(`Provider returned ${response.status}`);
      }
      const result = await db.rpc('finish_notification_job', { p_id: job.id, p_lease_token: job.lease_token, p_success: true });
      if (result.error) throw new Error('Delivery acknowledgement failed');
      delivered++;
    } catch (error) {
      await db.rpc('finish_notification_job', { p_id: job.id, p_lease_token: job.lease_token, p_success: false, p_error: error instanceof Error ? error.message : 'Delivery failed' });
    }
  }
  return json({ claimed: jobs?.length ?? 0, delivered });
});
