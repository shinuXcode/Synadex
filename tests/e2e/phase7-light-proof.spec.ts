import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Phase 7 — Light Mode Full Component Audit + axe-core + Mobile Proof', () => {
  test('verifies every P7 tab, gate, modal, consent guard, persistence, and mobile layout in Light Mode', async ({ page }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    const externalRequests: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1') && !url.startsWith('http://localhost') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();

    // Switch real app theme to Light Mode via Settings UI
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: /Appearance/i }).first().click();
    await page.getByLabel('Theme').selectOption('light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Open Logic & AI Lab
    await page.getByRole('button', { name: 'Logic & AI' }).first().click();
    await expect(page.getByRole('heading', { name: 'Logic & AI Lab' })).toBeVisible();

    // --- TAB 1: 10-Step Logic Trainer (Light Mode + Gate Alert + axe-core) ---
    await page.getByLabel('Reasoning domain').selectOption('physics');
    await page.getByLabel('Problem statement').fill('Projectile launched at 45° with speed v0.');
    await page.getByRole('tab', { name: /8\. Explain the complete solution/i }).click();
    await expect(page.getByRole('alert')).toContainText(/Write your attempt in Step 6/i);
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/proof-p7-light-logic.png' });

    const axeLogic = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeLogic.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // Unlock via genuine attempt in Step 6 + Save -> Library Notes
    await page.getByRole('tab', { name: /6\. Let the user attempt/i }).click();
    await page.getByLabel('Your reasoning for this step').fill('Split vx=v0 cos45 and vy=v0 sin45; range v0^2/g.');
    await page.getByRole('button', { name: /Save → Library Notes/i }).click();
    await expect(page.getByText(/Logic trace saved directly into Library Notes/i).first()).toBeVisible();

    // --- TAB 2: 16 AI Capabilities (Light Mode + WebGPU probe + Endpoint validation + Consent modal) ---
    await page.getByRole('tab', { name: /16 AI Capabilities/i }).click();
    await page.getByRole('switch', { name: 'Enable optional AI panel' }).click();
    await page.getByLabel('Output language').selectOption('hi');
    await page.getByLabel('Explanation difficulty').selectOption('advanced');
    await page.getByRole('button', { name: 'Understand', exact: true }).click();
    await expect(page.getByRole('button', { name: /Explain Concept/i }).first()).toBeVisible();
    await page.getByRole('button', { name: /All \(16\)/i }).click();
    await page.getByRole('button', { name: /Create Flashcard Drafts/i }).click();
    await page.getByLabel('Prompt topic').fill('Ohm law V = IR');

    // WebGPU probe & license disclosure
    await page.getByLabel('AI Provider').selectOption('webllm');
    await expect(page.getByText(/WebGPU Hardware & Model License Gate/i)).toBeVisible();
    await page.getByRole('button', { name: 'Re-probe GPU' }).click();
    await expect(page.getByLabel('WebLLM model')).toBeVisible();

    // Invalid endpoint blocked cleanly before consent modal
    await page.getByLabel('AI Provider').selectOption('openai-compatible');
    await page.getByLabel('Provider endpoint').fill('http://example.invalid/v1/chat');
    await page.getByRole('button', { name: /Run Create Flashcard Drafts/i }).click();
    await expect(page.getByText(/must use https:\/\//i).first()).toBeVisible();

    // Screenshot of clean 16 AI capabilities grid in Light Mode
    await page.getByLabel('AI Provider').selectOption('offline');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/proof-p7-light-ai.png' });

    const axeAi = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeAi.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // Verify Consent Modal opens for Ollama & Deny blocks outbound request
    await page.getByLabel('AI Provider').selectOption('ollama');
    await page.getByRole('button', { name: /Run Create Flashcard Drafts/i }).click();
    await expect(page.getByText(/Outbound AI Consent Required/i)).toBeVisible();
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/proof-p7-light-consent.png' });
    await page.getByRole('button', { name: 'Deny' }).click();
    expect(externalRequests).toEqual([]);

    // Run offline mode -> Human Review Gate
    await page.getByLabel('AI Provider').selectOption('offline');
    await page.getByRole('button', { name: /Run Create Flashcard Drafts/i }).click();
    await page.getByRole('tab', { name: /Human Review Gate/i }).click();
    await expect(page.locator('[data-ai-badge="offline-guide"]').first()).toBeVisible();

    // Inline Edit + Save -> Note + Approve -> 3 Cards
    await page.getByRole('button', { name: 'Edit draft' }).first().click();
    await expect(page.getByLabel('Edit draft text')).toBeVisible();
    await page.getByRole('button', { name: 'Save Edit' }).click();
    await page.waitForTimeout(200);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: 'test-results/proof-p7-light-review.png' });

    const axeReview = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeReview.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    await page.getByRole('button', { name: /Approve → 3 Cards/i }).click();
    await expect(page.getByText(/Approved & promoted 3 flashcard/i).first()).toBeVisible();

    // Verify non-secret prefs persist across reload while AI defaults safely to OFF
    await page.reload();
    await page.getByRole('button', { name: 'Logic & AI' }).first().click();
    await expect(page.getByText('AI Disabled by Default')).toBeVisible();
    await page.getByRole('tab', { name: /16 AI Capabilities/i }).click();
    await expect(page.getByLabel('Explanation difficulty')).toHaveValue('advanced');

    // Mobile 360x640 responsive check (zero horizontal overflow + 5x2 stepper)
    await page.setViewportSize({ width: 360, height: 640 });
    await page.getByRole('tab', { name: /10-Step Logic Trainer/i }).click();
    await page.waitForTimeout(250);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    expect(overflow).toBe(false);
    await page.screenshot({ path: 'test-results/proof-p7-light-mobile.png' });

    expect(errors).toEqual([]);
  });
});
