import { z } from 'npm:zod@4';
import { admin, authenticatedUser, cors, dbError, hash, json, readBody } from '../_shared/http.ts';

const schema = z.object({
  organization_id: z.uuid(),
  reporter_name: z.string().trim().min(1).max(100),
  reporter_contact: z.string().trim().min(5).max(200),
  description: z.string().trim().min(20).max(5000),
  location_details: z.string().trim().min(5).max(1000),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  urgency: z.enum(['low', 'normal', 'urgent']),
  idempotency_key: z.uuid(),
  consent: z.literal(true),
  website: z.string().max(0).optional(),
});
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const requestId = crypto.randomUUID();
  if (req.method !== 'POST') return json({ error: { message: 'POST required.' } }, 405, requestId);
  try {
    const data = schema.parse(JSON.parse(new TextDecoder().decode(await readBody(req, 16000))));
    const user = await authenticatedUser(req);
    if (!user) return json({ error: { message: 'Continue as a guest or sign in before sending a report.' } }, 401, requestId);
    // The hosted gateway supplies this header; never accept a client-provided rate key.
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown';
    const rateKey = await hash(`${Deno.env.get('RATE_LIMIT_SALT') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}:${ip}:${new Date().toISOString().slice(0,10)}`);
    const { data: id, error } = await admin().rpc('ingest_rescue_report', { p_data: data, p_reporter_id: user.id, p_rate_key: rateKey, p_payload_hash: await hash(JSON.stringify(data)) });
    if (error) return dbError(error, requestId);
    return json({ id, status: 'submitted', requestId }, 201, requestId);
  } catch (error) {
    return json({ error: { code: 'VALIDATION_ERROR', message: error instanceof z.ZodError ? error.issues[0].message : 'Invalid report. Check the fields and try again.' }, requestId }, 400, requestId);
  }
});
