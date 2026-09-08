import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  headless: true,
  ...(process.platform === 'darwin'
    ? { executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' }
    : {}),
});
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('http://127.0.0.1:8081');
  await page.getByRole('link', { name: 'Find your companion' }).waitFor();
  assert.equal(
    await page.getByText('DEMO WORKSPACE', { exact: false }).count(),
    0,
    'Production must use the live project',
  );
  assert.equal(await page.locator('link[rel="manifest"]').count(), 1);
  await page.getByRole('link', { name: 'Find your companion' }).click();
  await page.getByRole('heading', { name: 'Some things just click.' }).waitFor();
  await page.getByRole('link', { name: 'Sign in', exact: true }).click();
  await page.getByRole('textbox', { name: 'Email address' }).waitFor();
  assert.equal(await page.getByRole('button', { name: 'Explore as staff' }).count(), 0);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.goto('http://127.0.0.1:8081/offline-check');
  await page.getByRole('heading', { name: 'A little pause.' }).waitFor();
  await context.setOffline(false);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: production uses live Supabase, hides demo controls, serves auth, and shows a private-data-free offline page.',
  );
} finally {
  await browser.close();
}
