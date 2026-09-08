import { loadEnvFile } from 'node:process';
import assert from 'node:assert/strict';
loadEnvFile('.env.local');
const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
assert(url && key, 'Configure the Supabase environment first.');
async function request(path, body) {
  return fetch(`${url}${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
const pets = await request('/rest/v1/rpc/get_public_pets', {});
assert.equal(pets.status, 200);
const publicPets = await pets.json();
assert(Array.isArray(publicPets));
for (const pet of publicPets)
  for (const field of [
    'internal_notes',
    'medical_notes',
    'reporter_contact',
    'location_details',
    'answers',
  ])
    assert(!(field in pet));
console.log('PASS: live public catalog responds with the safe projection.');
for (const table of [
  'animals',
  'medical_summaries',
  'adoption_applications',
  'rescue_reports',
  'audit_events',
]) {
  const response = await request(`/rest/v1/${table}?select=*&limit=1`);
  assert(
    [401, 403].includes(response.status),
    `${table} must deny public reads (${response.status})`,
  );
}
console.log('PASS: private records deny anonymous reads.');
const action = await request('/rest/v1/rpc/approve_application', {
  p_id: crypto.randomUUID(),
  p_reason: 'Anonymous smoke test',
  p_checklist: {},
});
assert([401, 403, 404].includes(action.status), 'Anonymous clients cannot execute approvals.');
const upload = await request('/functions/v1/upload-pet-media', {});
assert.equal(upload.status, 401);
const worker = await request('/functions/v1/notification-worker', {});
assert.equal(worker.status, 401);
const invalidReport = await request('/functions/v1/submit-rescue-report', {});
assert.equal(invalidReport.status, 400);
assert(invalidReport.headers.get('x-request-id'));
console.log('PASS: deployed Edge Functions enforce auth and report validation with request IDs.');
