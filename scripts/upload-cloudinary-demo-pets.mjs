import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const envText = await readFile(resolve(root, '.env.local'), 'utf8');
const env = Object.fromEntries(
  envText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => {
      const index = line.indexOf('=');
      return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')];
    }),
);

const cloudName = env.CLOUDINARY_CLOUD_NAME;
const apiKey = env.CLOUDINARY_API_KEY;
const apiSecret = env.CLOUDINARY_API_SECRET;
if (!cloudName || !apiKey || !apiSecret) {
  throw new Error('CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET are required in .env.local.');
}

const sourceDirectory = '/Users/christiannayre/Downloads/pets';
const assets = [
  ['42c60af43119dd7e0d26782e0d2313c0.jpg', 'luna'],
  ['66c195336114a71ec84efba43747131d.jpg', 'milo'],
  ['b766a656aa330b878e9aed5ee635f098.jpg', 'snowy'],
  ['c985fc2a7946a02f0e94361434b5adac.jpg', 'ash'],
  ['c5987b63d553ae22746e3c36a9e150a7.jpg', 'archie'],
  ['c8379897e440c6604459a0e430686db3.jpg', 'olive'],
  ['ccdce46c3b2e6a2e9397218e39b18cf4.jpg', 'buddy'],
  ['d0270046239581962b09e2ded021d300.jpg', 'daisy'],
  ['ea44336ac9d22afe21abb4f713e7ffea.jpg', 'bruno'],
  ['f34d1bae1b4a9f05a8efc84ab6c3f49a.jpg', 'maple'],
  ['fe0cdc0924d06304747cb3140a46720b.jpg', 'cleo'],
];

async function upload([filename, id]) {
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'pawlink/demo-pets';
  const signatureSource = `folder=${folder}&overwrite=true&public_id=${id}&timestamp=${timestamp}${apiSecret}`;
  const signature = createHash('sha1').update(signatureSource).digest('hex');
  const bytes = await readFile(resolve(sourceDirectory, filename));
  const form = new FormData();
  form.set('file', new Blob([bytes], { type: 'image/jpeg' }), basename(filename));
  form.set('api_key', apiKey);
  form.set('timestamp', String(timestamp));
  form.set('signature', signature);
  form.set('folder', folder);
  form.set('public_id', id);
  form.set('overwrite', 'true');
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(`${id}: ${result.error?.message ?? 'Cloudinary upload failed.'}`);
  return {
    id,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    url: result.secure_url,
  };
}

const uploaded = [];
for (const asset of assets) uploaded.push(await upload(asset));
console.log(JSON.stringify(uploaded, null, 2));
