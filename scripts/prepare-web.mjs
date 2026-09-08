import { readFileSync, writeFileSync } from 'node:fs';
const path = 'dist/index.html';
let html = readFileSync(path, 'utf8');
// Expo's single-page export uses its own HTML shell; +html is for SSR/static routes.
// Add install metadata to the export without introducing server-rendering dependencies.
if (!html.includes('rel="manifest"')) {
  html = html.replace(
    '</head>',
    '<link rel="manifest" href="/manifest.json"/><meta name="theme-color" content="#315C46"/><meta name="description" content="Thoughtful shelter adoption, human-reviewed applications, and private animal rescue reporting."/></head>',
  );
}
writeFileSync(path, html);
