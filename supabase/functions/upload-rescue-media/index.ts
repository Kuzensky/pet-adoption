import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';
import { admin, authenticatedUser, cors, dbError, json, readBody } from '../_shared/http.ts';
import { imageDimensions } from '../_shared/image-dimensions.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const requestId = crypto.randomUUID();
  if (req.method !== 'POST') return json({ error: { message: 'POST required.' } }, 405, requestId);
  const user = await authenticatedUser(req);
  if (!user) return json({ error: { message: 'Continue as a guest or sign in.' } }, 401, requestId);
  const params = new URL(req.url).searchParams;
  const report = params.get('report') ?? '', key = params.get('key') ?? '', alt = params.get('alt')?.trim() ?? '';
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  if (!uuid.test(report) || !uuid.test(key) || !alt || alt.length > 160)
    return json({ error: { message: 'Choose a report and describe your photo.' } }, 400, requestId);
  const db = admin(); let uploadedPath: string | null = null;
  try {
    const bytes = await readBody(req, 5 * 1024 * 1024);
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map(n => n.toString(16).padStart(2, '0')).join('');
    const args = { p_actor: user.id, p_report: report, p_key: key, p_hash: digest, p_alt: alt };
    const permission = await db.rpc('authorize_rescue_upload', args);
    if (permission.error) return dbError(permission.error, requestId);
    if (permission.data) return json(permission.data, 200, requestId);
    const dimensions = imageDimensions(bytes);
    if (!dimensions || !dimensions.width || !dimensions.height || dimensions.width * dimensions.height > 12_000_000)
      throw new Error('Invalid image.');
    const image = await Image.decode(bytes);
    const scale = Math.min(1, 1600 / image.width, 1600 / image.height);
    if (scale < 1) image.resize(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)));
    const photo = await image.encodeJPEG(85);
    const path = `${report}/${crypto.randomUUID()}.jpg`;
    const uploaded = await db.storage.from('rescue-evidence').upload(path, photo, { contentType: 'image/jpeg', upsert: false });
    if (uploaded.error) throw uploaded.error;
    uploadedPath = path;
    const registered = await db.rpc('register_rescue_media', { ...args, p_path: path });
    if (registered.error) { await db.storage.from('rescue-evidence').remove([path]); return dbError(registered.error, requestId); }
    // A concurrent retry may have registered the same key while this upload ran.
    if (registered.data.path !== path) await db.storage.from('rescue-evidence').remove([path]);
    return json(registered.data, 201, requestId);
  } catch {
    if (uploadedPath) await db.storage.from('rescue-evidence').remove([uploadedPath]);
    return json({ error: { message: 'Photo could not be processed. Use a JPEG or PNG smaller than 5 MB and 12 megapixels.' } }, 400, requestId);
  }
});
