import { Image } from 'https://deno.land/x/imagescript@1.3.0/mod.ts';
import { admin, authenticatedUser, cors, dbError, json, readBody } from '../_shared/http.ts';

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const requestId = crypto.randomUUID();
  if (req.method !== 'POST') return json({ error: { message: 'POST required.' } }, 405, requestId);
  const user = await authenticatedUser(req);
  if (!user) return json({ error: { message: 'Sign in to upload photos.' } }, 401, requestId);
  try {
    const url = new URL(req.url);
    const listingId = url.searchParams.get('listing_id') ?? '';
    const alt = url.searchParams.get('alt')?.trim() ?? '';
    if (!/^[0-9a-f-]{36}$/i.test(listingId) || alt.length < 1 || alt.length > 160) return json({ error: { message: 'Listing and photo description are required.' } }, 400, requestId);
    const db = admin();
    const authorized = await db.rpc('authorize_media_upload', { p_actor: user.id, p_listing_id: listingId });
    if (authorized.error) return dbError(authorized.error, requestId);
    const bytes = await readBody(req, 5 * 1024 * 1024);
    const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const png = bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
    if (!jpeg && !png) return json({ error: { message: 'Use a JPEG or PNG image, up to 5 MB.' } }, 400, requestId);
    // Inspect dimensions before decoding to reject decompression bombs.
    let width = 0, height = 0;
    if (png && bytes.length >= 24) {
      const view = new DataView(bytes.buffer); width = view.getUint32(16); height = view.getUint32(20);
    } else if (jpeg) {
      let i = 2;
      while (i + 9 < bytes.length) {
        if (bytes[i] !== 255) break;
        const marker = bytes[i + 1];
        if (marker === 0xda || marker === 0xd9) break;
        const length = (bytes[i + 2] << 8) | bytes[i + 3];
        if ([0xc0, 0xc1, 0xc2].includes(marker)) { height = (bytes[i + 5] << 8) | bytes[i + 6]; width = (bytes[i + 7] << 8) | bytes[i + 8]; break; }
        if (length < 2) break;
        i += length + 2;
      }
    }
    if (!width || !height || width * height > 12_000_000) return json({ error: { message: 'Use a photo smaller than 12 megapixels.' } }, 400, requestId);
    const decoded = await Image.decode(bytes);
    if (decoded.width > 1600 || decoded.height > 1600) decoded.resize(Math.round(decoded.width * Math.min(1600 / decoded.width, 1600 / decoded.height)), Math.round(decoded.height * Math.min(1600 / decoded.width, 1600 / decoded.height)));
    // A fresh pixel-only JPEG strips EXIF, GPS, and all original metadata.
    const clean = await decoded.encodeJPEG(85);
    const path = `${listingId}/${crypto.randomUUID()}.jpg`;
    const upload = await db.storage.from('pet-media').upload(path, clean, { contentType: 'image/jpeg', upsert: false });
    if (upload.error) throw upload.error;
    const attached = await db.rpc('attach_pet_media', { p_actor: user.id, p_listing_id: listingId, p_path: path, p_alt: alt });
    if (attached.error) { await db.storage.from('pet-media').remove([path]); return dbError(attached.error, requestId); }
    return json({ id: attached.data, path, requestId }, 201, requestId);
  } catch { return json({ error: { message: 'Photo could not be processed. Use a smaller JPEG or PNG.' }, requestId }, 400, requestId); }
});
