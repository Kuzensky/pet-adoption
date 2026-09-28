import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from '@playwright/test';

// Keep the native app icon, favicon, and PWA icons in sync with the SVG mark.
const svg = await readFile(resolve('public/icon.svg'), 'utf8');
const browser = await chromium.launch({
  executablePath: process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : undefined,
  headless: true,
});

try {
  for (const [path, size] of [
    ['assets/icon.png', 1024],
    ['assets/favicon.png', 256],
    ['public/icon-192.png', 192],
    ['public/icon-512.png', 512],
  ]) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    await page.setContent(`<style>html,body{margin:0;width:100%;height:100%}svg{display:block;width:100%;height:100%}</style>${svg}`);
    await page.screenshot({ path: resolve(path), omitBackground: false });
    await page.close();
  }
} finally {
  await browser.close();
}
