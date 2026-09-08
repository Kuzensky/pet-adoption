import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
const browser = await chromium.launch({
  headless: true,
  ...(process.platform === 'darwin'
    ? { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }
    : {}),
});
try {
  const page = await browser.newPage();
  const svg = await readFile('public/icon.svg', 'utf8');
  await page.setContent(
    `<style>body{margin:0;background:#315C46}svg{width:100vw;height:100vh;display:block}</style>${svg}`,
  );
  for (const [size, path] of [
    [1024, 'assets/icon.png'],
    [512, 'public/icon-512.png'],
    [192, 'public/icon-192.png'],
    [64, 'assets/favicon.png'],
  ]) {
    await page.setViewportSize({ width: size, height: size });
    await page.screenshot({ path });
  }
} finally {
  await browser.close();
}
