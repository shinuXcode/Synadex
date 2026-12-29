import { test, expect } from '@playwright/test';

test.describe('Phase 8 — Expanded Packs, Formula Packs & Dashboard Resource Widget (Light Mode)', () => {
  test('filters/installs packs, shows live Resource Updates widget, and toggles expanded formulas', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();

    // Switch to Light Mode
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: /Appearance/i }).first().click();
    await page.getByLabel('Theme').selectOption('light');

    // Open Discovery & Cal -> Expanded Packs (21 packs)
    await page.getByRole('button', { name: 'Discovery & Cal' }).first().click();
    await page.getByRole('tab', { name: /Expanded Packs/i }).click();
    await expect(page.getByText(/Showing 21 \/ 21 schema-validated syllabus templates/i)).toBeVisible();

    await page.getByLabel('Filter exam pack category').selectOption('government');
    await expect(page.getByText(/IBPS \/ Banking PO/i)).toBeVisible();
    await page.getByLabel('Filter exam pack category').selectOption('all');
    await page.getByLabel('Search expanded exam packs').fill('NEET PG');
    await expect(page.getByText('NEET PG')).toBeVisible();
    await page.getByLabel('Search expanded exam packs').fill('');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/proof-p8-light-packs.png' });

    // Verify Resource Updates widget in Study Hub Dashboard
    await page.getByRole('button', { name: 'Study Hub' }).first().click();
    await expect(page.getByText(/Resource Updates \(REQ-053\)/i)).toBeVisible();
    await page.getByText(/Resource Updates \(REQ-053\)/i).scrollIntoViewIfNeeded();
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/proof-p8-light-dashboard-widget.png' });

    // Verify Expanded Formula Packs toggle in MasteryView
    await page.getByRole('button', { name: 'Mastery & Graph' }).first().click();
    await page.getByRole('tab', { name: /Formulas/i }).click();
    await expect(page.getByRole('button', { name: /Expanded Packs \(26\)/i })).toBeVisible();
    await expect(page.getByText('Nernst Equation (298 K)')).toBeVisible();

    expect(errors).toEqual([]);
  });
});
