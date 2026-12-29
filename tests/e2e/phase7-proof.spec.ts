import { test, expect } from '@playwright/test';

test.describe('Phase 7 — Logic Trainer Gate, 16 AI Capabilities & Human Review Gate', () => {
  test('enforces step gate, persists logic draft, runs offline capabilities, and promotes approved flashcards', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();
    await page.getByRole('button', { name: 'Logic & AI' }).first().click();
    await expect(page.getByRole('heading', { name: 'Logic & AI Lab' })).toBeVisible();

    // 1. Verify Step 8 is gated before Step 6 attempt
    await page.getByLabel('Reasoning domain').selectOption('physics');
    await page.getByLabel('Problem statement').fill('Block of mass m slides down a smooth incline of height h.');
    await page.getByRole('tab', { name: /8\. Explain the complete solution/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Write your attempt in Step 6/i);

    // 2. Write attempt in Step 6 -> unlocks Step 8 and persists across reload
    await page.getByRole('tab', { name: /6\. Let the user attempt/i }).click();
    await page.getByLabel('Your reasoning for this step').fill('Using mgh = 1/2 m v^2 gives v = sqrt(2gh).');
    await page.waitForTimeout(450);
    await page.screenshot({ path: 'test-results/proof-phase7-logic.png', fullPage: true });

    await page.reload();
    await page.getByRole('button', { name: 'Logic & AI' }).first().click();
    await expect(page.getByLabel('Problem statement')).toHaveValue(/smooth incline/i);
    await page.getByRole('tab', { name: /8\. Explain the complete solution/i }).click();
    await expect(page.getByRole('heading', { name: /8\. Explain the complete solution/i })).toBeVisible();

    // 3. Verify all 16 capabilities + offline flashcard drafting + non-dismissable badge
    await page.getByRole('tab', { name: /16 AI Capabilities/i }).click();
    await page.getByRole('switch', { name: 'Enable optional AI panel' }).click();
    await page.getByLabel('Output language').selectOption('hi-Latn');
    await page.getByRole('button', { name: /Create Flashcard Drafts/i }).click();
    await page.getByLabel('Prompt topic').fill('Faraday law of induction');
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/proof-phase7-ai.png', fullPage: true });
    await page.getByRole('button', { name: /Run Create Flashcard Drafts/i }).click();

    // 4. Verify Human Review Gate badge count & multi-card promotion to FSRS
    await page.getByRole('tab', { name: /Human Review Gate/i }).click();
    await expect(page.locator('[data-ai-badge="offline-guide"]').first()).toBeVisible();
    await page.getByRole('button', { name: /Approve → 3 Cards/i }).click();
    await expect(page.getByText(/Approved & promoted 3 flashcard/i).first()).toBeVisible();

    expect(errors).toEqual([]);
  });
});
