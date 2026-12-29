import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Final Completion — Admin Notification Center, Hold-to-Confirm, Worker Import & Multi-Section CBT', () => {
  test('exercises admin push broadcast, hold-to-confirm UI, worker bulk import, and section CBT tabs in Light Mode', async ({ page }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();

    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: /Appearance/i }).first().click();
    await page.getByLabel('Theme').selectOption('light');

    // 1. Open Notification Center -> Admin Push -> Setup PBKDF2 PIN -> Push Update
    await page.getByRole('button', { name: 'Open notifications' }).click();
    await page.getByRole('tab', { name: /Admin Push/i }).click();
    await page.getByLabel('New admin passcode').fill('9988');
    await page.getByRole('button', { name: /Set & Unlock/i }).click();
    await page.getByLabel('Broadcast title').fill('Synadex Web Core v0.2.1 Released');
    await page.getByLabel('Broadcast message').fill('Admin Notification Center and ig.odt UI upgrades are live.');
    await page.getByLabel('App version').fill('0.2.1');
    await page.getByRole('button', { name: 'Push Notification' }).click();
    await expect(page.getByText(/Published "Synadex Web Core v0.2.1 Released"/i)).toBeVisible();
    await page.screenshot({ path: 'test-results/proof-admin-push.png' });

    const axeAdmin = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeAdmin.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // Verify published notification appears in Updates & Alerts feed
    await page.getByRole('tab', { name: /Updates & Alerts/i }).click();
    await expect(page.getByText('Synadex Web Core v0.2.1 Released')).toBeVisible();
    await page.screenshot({ path: 'test-results/proof-admin-feed.png' });
    await page.keyboard.press('Escape');

    // 2. Verify Hold-to-Confirm exists inside Settings -> Privacy Wipe dialog
    await page.getByRole('button', { name: 'Privacy' }).first().click();
    await page.getByRole('button', { name: 'Wipe Local Data' }).click();
    await expect(page.getByRole('button', { name: /Hold to Wipe/i })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    // 3. Practice & CBT — Load Demo Fixtures (multi-subject), verify Bulk Import Worker & Multi-Section CBT tabs
    await page.getByRole('button', { name: 'Practice & CBT' }).first().click();
    await page.getByRole('button', { name: /Load Demo Fixtures/i }).first().click();
    await page.getByRole('tab', { name: /Bulk Import/i }).click();
    await page.getByLabel('Bulk import payload').fill(
      '[{"type":"single-mcq","subject":"Physics","stem":"Worker import test: SI unit of energy?","options":["A: J","B: N"],"correctAnswer":"A","source":"Test","license":"CC0"}]'
    );
    await page.getByRole('button', { name: /Validate & Preview/i }).click();
    await expect(page.getByText(/Valid: 1/i)).toBeVisible();
    await page.getByRole('button', { name: /Commit Valid Rows \(1\)/i }).click();

    // Start mock across subjects -> verify Multi-Section tabs
    await page.getByRole('tab', { name: /CBT Mock/i }).click();
    const startBtn = page.getByRole('button', { name: /Start/i }).first();
    await startBtn.click();
    await expect(page.getByRole('group', { name: 'Exam sections' })).toBeVisible();
    await page.screenshot({ path: 'test-results/proof-cbt-sections.png' });

    expect(errors).toEqual([]);
  });
});
