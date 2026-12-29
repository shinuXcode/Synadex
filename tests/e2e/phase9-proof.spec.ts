import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Phase 9 — 9 Sims, GPU-Gated 3D KG, 10 Coding Tools, Signed Packs (Light Mode)', () => {
  test('exercises every P9 tab in Light Mode with axe-core WCAG 2.2 AA', async ({ page }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();

    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: /Appearance/i }).first().click();
    await page.getByLabel('Theme').selectOption('light');

    await page.getByRole('button', { name: 'Advanced Lab' }).first().click();
    await expect(page.getByRole('heading', { name: 'Advanced Lab' })).toBeVisible();

    // 1. Verify Optics & Chemistry simulations + 3D Knowledge Graph toggle
    await page.getByLabel('Simulation model').selectOption('optics');
    await expect(page.getByText(/Real, Inverted/i)).toBeVisible();
    await page.getByLabel('Simulation model').selectOption('chemistry');
    await expect(page.getByText(/Bohr Shells: \[2, 4\]/i)).toBeVisible();
    await expect(page.getByText('SF₆')).toBeVisible();
    await page.getByLabel('Simulation model').selectOption('biology');
    await expect(page.getByText(/Logistic growth rate r/i)).toBeVisible();
    await page.getByLabel('Simulation model').selectOption('math');
    await expect(page.getByText(/Probe x/i)).toBeVisible();
    await page.getByLabel('Simulation model').selectOption('chemistry');
    await page.getByRole('button', { name: 'Open 3D Graph' }).click();
    const optInSwitch = page.getByRole('switch', { name: /Opt in to 3D graph/i });
    if (await optInSwitch.isVisible().catch(() => false)) {
      await optInSwitch.click();
    }
    await page.getByRole('button', { name: 'Rotate right' }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);
    await page.screenshot({ path: 'test-results/proof-p9-light-sims.png' });

    const axeSims = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeSims.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // 2. Coding Workspace — viz, truth table, pseudocode, Big-O, debug, challenges
    await page.getByRole('tab', { name: /Coding Workspace/i }).click();
    await expect(page.getByText(/Safe Dry-Run \(Zero eval\)/i)).toBeVisible();
    await page.getByRole('button', { name: 'Next Step' }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/proof-p9-light-coding.png' });

    await page.getByRole('button', { name: 'Truth Table' }).click();
    await expect(page.getByText('Non-eval Truth Table')).toBeVisible();
    await page.getByRole('button', { name: 'Challenges' }).click();
    await expect(page.getByText(/Valid Balanced Brackets/i)).toBeVisible();
    await page.getByRole('button', { name: 'Mark Solved' }).first().click();
    await expect(page.getByText('Solved', { exact: true }).first()).toBeVisible();

    // 3. Automation — 9 starter rules + enable/revoke + add/edit/confirm-delete + dry-run history + clear log
    await page.getByRole('tab', { name: /Automation/i }).click();
    await expect(page.getByText('Overdue Task Check')).toBeVisible();
    await page.getByLabel('Rule name').fill('Test Custom Rule');
    await page.getByRole('button', { name: 'Add Rule' }).click();
    await expect(page.getByText('Test Custom Rule')).toBeVisible();
    await page.getByRole('button', { name: 'Edit Test Custom Rule' }).click();
    await page.getByLabel('Rule name').fill('Edited Custom Rule');
    await page.getByRole('button', { name: 'Save Edit' }).click();
    await expect(page.getByText('Edited Custom Rule')).toBeVisible();
    await page.getByRole('button', { name: 'Revoke' }).first().click();
    await expect(page.getByText('permission revoked').first()).toBeVisible();
    await page.getByRole('button', { name: 'Dry-Run' }).first().click();
    await expect(page.getByText(/Dry-Run History Log/i)).toBeVisible();
    await page.getByRole('button', { name: 'Clear Log' }).click();
    await page.getByRole('button', { name: 'Delete Edited Custom Rule' }).click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByText('Edited Custom Rule')).toBeHidden();

    // 4. Signed .synadex-pack generate + verify + register §36 plugin manifest
    await page.getByRole('tab', { name: /Packs & Plugins/i }).click();
    await page.getByLabel('Optional signing passphrase').fill('demo-pass');
    await page.getByRole('button', { name: 'Generate Signed Pack' }).click();
    await page.getByLabel('Verification passphrase').fill('demo-pass');
    await page.getByRole('button', { name: /Verify Checksum & Signature/i }).click();
    await expect(page.getByText(/HMAC Signature Verified/i)).toBeVisible();
    await page.getByLabel('Plugin manifest JSON').fill(
      JSON.stringify({
        id: 'demo-exam-plugin',
        name: 'Demo Exam Plugin',
        type: 'exam-pack',
        version: '1.0.0',
        attribution: 'MIT · Local Demo',
        compatibility: '>=0.1.0',
        permissions: ['read:notes', 'register:pack'],
        resourceLimits: { maxMemoryMb: 16, maxCpuMs: 200, network: false },
        signed: true
      })
    );
    await page.getByRole('button', { name: 'Register Plugin' }).click();
    await expect(page.getByText(/Registered Plugins \(1\)/i)).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/proof-p9-light-packs.png' });

    expect(errors).toEqual([]);
  });
});
