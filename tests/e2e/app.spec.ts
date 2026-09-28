import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('landing, shareable filters, and accessible 320px report form', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByText('Adopt love,', { exact: false }).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/landing-desktop.png', fullPage: true });
  await page.getByRole('link', { name: 'View pets' }).click();
  await page.getByRole('radio', { name: 'Cats', exact: true }).click();
  await expect(page).toHaveURL(/species=cat/);
  await expect(page.getByRole('link', { name: /Meet Luna,/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Meet Milo,/ })).toHaveCount(0);
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/report');
  await expect(page.getByRole('textbox', { name: 'Your name', exact: true })).toBeVisible();
  await page.getByRole('checkbox').focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('checkbox')).toBeChecked();
  await page.screenshot({ path: 'test-results/report-mobile.png', fullPage: true });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  const a11y = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(a11y.violations).toEqual([]);
  expect(errors).toEqual([]);
});

test('staff intake and photo → admin approval → public profile', async ({ page }) => {
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Explore as staff' }).click();
  await page.getByRole('link', { name: 'Intake a pet' }).click();
  await page.getByRole('textbox', { name: 'Pet’s name' }).fill('Poppy');
  await page.getByRole('textbox', { name: 'Age shown on profile' }).fill('About 2 years');
  await page
    .getByRole('textbox', { name: 'Their story' })
    .fill('A gentle little companion who loves a quiet walk and a sunny spot to nap.');
  await page
    .getByRole('textbox', { name: 'Public care requirements' })
    .fill('A patient home, daily exercise and regular veterinary care.');
  await page
    .getByRole('textbox', { name: 'Internal intake / custody notes' })
    .fill('Private custody note that must never be published.');
  await page.getByRole('button', { name: 'Create animal & save draft' }).click();
  await expect(page.getByRole('heading', { name: 'Profile photos' })).toBeVisible();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose & upload a photo' }).click();
  await (await chooserPromise).setFiles('assets/hero-dog.jpg');
  await expect(
    page.getByText('Photo uploaded.', { exact: false }).filter({ visible: true }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Return to dashboard for review' }).click();
  await page.getByRole('button', { name: 'Submit for review', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Reason / decision note' })
    .fill('Photos and public care description are ready for review.');
  await page.getByRole('button', { name: 'Confirm action' }).click();
  await page.getByRole('radio', { name: 'admin', exact: true }).click();
  await page.getByRole('button', { name: 'Approve listing', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Reason / decision note' })
    .fill('Public text and sanitized photo reviewed and approved.');
  await page.getByRole('button', { name: 'Confirm action' }).click();
  await page.getByRole('link', { name: 'Find a pet', exact: true }).click();
  await page.getByRole('link', { name: /Meet Poppy,/ }).click();
  await expect(page.getByRole('heading', { name: 'Meet Poppy.' })).toBeVisible();
  await expect(
    page.getByText('Private custody note that must never be published.', { exact: true }),
  ).toHaveCount(0);
});

test('adopter application → staff review → reservation → placement', async ({ page }) => {
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Explore as adopter', exact: true }).click();
  await page.getByRole('link', { name: 'Meet the pets', exact: true }).click();
  await page.getByRole('link', { name: /Meet Milo,/ }).click();
  await page.getByRole('link', { name: 'Apply to adopt Milo' }).click();
  await page.getByRole('textbox', { name: 'Contact email or phone' }).fill('alex@example.org');
  await page
    .getByRole('textbox', { name: 'Tell us about your home' })
    .fill('A secure home with a quiet garden and two adults.');
  await page
    .getByRole('textbox', { name: 'What is your experience with pets?' })
    .fill('I have cared for dogs for many years.');
  await page
    .getByRole('textbox', { name: 'How would you care for your new companion?' })
    .fill('Daily walks, enrichment, companionship and regular veterinary care.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Submit application' }).click();
  await page.getByRole('link', { name: 'View my applications' }).click();
  await expect(
    page.getByText('submitted', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await page.getByRole('radio', { name: 'staff', exact: true }).click();
  await page.getByRole('button', { name: 'Application review', exact: true }).click();
  const confirm = async (reason: string) => {
    await page.getByRole('textbox', { name: 'Reason / decision note' }).fill(reason);
    await page.getByRole('button', { name: 'Confirm action', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Confirm action', exact: true })).toHaveCount(0);
  };
  await page.getByRole('button', { name: 'Start review', exact: true }).click();
  await confirm('Reviewed the application and household information.');
  await page.getByRole('button', { name: 'Schedule interview', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Interview date and time (your local time)' })
    .fill('2027-10-15T14:30');
  await page
    .getByRole('textbox', { name: 'Meeting instructions' })
    .fill('Meet at the shelter reception with the adoption team.');
  await confirm('Interview arranged with the adopter.');
  await page.getByRole('button', { name: 'Review checklist & approve', exact: true }).click();
  for (const checkbox of await page.getByRole('checkbox').all()) await checkbox.check();
  await confirm('All four review items discussed and confirmed.');
  await expect(page.getByText('approved', { exact: true }).filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: 'Complete placement', exact: true }).click();
  await confirm('Actual handover completed with the adopter today.');
  await expect(
    page.getByText('placement completed', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await page.getByRole('radio', { name: 'adopter', exact: true }).click();
  await expect(
    page.getByText('placement completed', { exact: true }).filter({ visible: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'View details & timeline' }).click();
  await expect(page.getByText('Actual handover completed with the adopter today.')).toBeVisible();
});

test('private report → triage → staff resolution', async ({ page }) => {
  await page.goto('/report');
  await page.getByRole('textbox', { name: 'Your name', exact: true }).fill('A concerned neighbor');
  await page.getByRole('textbox', { name: 'Contact email or phone' }).fill('neighbor@example.org');
  await page
    .getByRole('textbox', { name: 'Where is the animal?' })
    .fill('Private landmark near the village gate');
  await page
    .getByRole('textbox', { name: 'What’s happening?' })
    .fill('A small dog is resting near the gate and appears to need help.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Send private report' }).click();
  await expect(page.getByText('Thank you for looking out for them.')).toBeVisible();
  // Navigate within the app to preserve the intentionally in-memory demo workspace.
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: 'Explore as staff' }).click();
  await page.getByRole('button', { name: 'Rescue triage', exact: true }).click();
  await expect(page.getByText('Location: Private landmark near the village gate')).toBeVisible();
  await page.getByRole('button', { name: 'Triage', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Reason / decision note' })
    .fill('Reviewed the report and available shelter capacity.');
  await page.getByRole('button', { name: 'Confirm action' }).click();
  await page.getByRole('button', { name: 'Resolve', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Reason / decision note' })
    .fill('Shelter staff completed the response and confirmed the outcome.');
  await page.getByRole('button', { name: 'Confirm action' }).click();
  await expect(page.getByText('resolved', { exact: true }).filter({ visible: true })).toBeVisible();
});

test('mobile dock, Activity gate, and Settings navigation', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto('/');
  await page.screenshot({ path: 'test-results/landing-mobile.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  const dock = page.getByRole('navigation', { name: 'Primary' });
  expect(await dock.evaluate(element => getComputedStyle(element).backdropFilter)).toContain('blur(');
  await expect(dock.getByRole('link', { name: 'Home', exact: true })).toBeVisible();
  await expect(dock.getByRole('link', { name: 'Report an animal' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Report an animal' }).last().click();
  await expect(page).toHaveURL(/\/report$/);
  await page.goBack();
  await dock.getByRole('link', { name: 'Activity', exact: true }).click();
  await expect(page.getByText('Sign in to see your applications')).toBeVisible();
  await page.getByRole('button', { name: 'Account menu' }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  await expect(page.getByText('Appearance and accessibility')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});

test('signed-in Home and Activity use account data', async ({ page }) => {
  await page.goto('/auth');
  await page.getByRole('button', { name: 'Explore as adopter' }).click();
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByText('Active applications')).toBeVisible();
  await page.getByRole('link', { name: 'Activity', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My applications' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'My reports' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();
});

test('onboarding explains the journey and offers public choices', async ({ page }) => {
  await page.goto('/onboarding');
  await expect(page.getByRole('heading', { name: 'Welcome to PawLink.' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Meet them. Know them.' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Look out for every paw.' })).toBeVisible();
  await page.getByRole('button', { name: 'Browse pets' }).click();
  await expect(page).toHaveURL(/\/pets$/);
});
