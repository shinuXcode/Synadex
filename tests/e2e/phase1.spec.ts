import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Phase 1 Web Core E2E', () => {
  test('E2E-01: Onboarding shows on first launch, skips, replays, and persists', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('dialog', { name: /Setup \(1\/12\)/i })).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('dialog', { name: /Setup \(2\/12\)/i })).toBeVisible();
    await page.getByRole('button', { name: 'Skip setup' }).click();
    await expect(page.getByRole('heading', { name: 'Core Workspace' })).toBeVisible();

    // Reload stays dismissed
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Core Workspace' })).toBeVisible();
    await expect(page.getByRole('dialog', { name: /Setup/i })).toHaveCount(0);

    // Replay works
    await page.getByRole('button', { name: /Replay Onboarding/i }).click();
    await expect(page.getByRole('dialog', { name: /Setup \(1\/12\)/i })).toBeVisible();
  });

  test('E2E-11: Persists settings across reload and works offline', async ({ page, context }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();

    await page.getByRole('button', { name: 'Open Settings' }).click();
    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByLabel('Theme').selectOption('light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Wait for Workbox service worker to install and control this page before going offline
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) {
          await new Promise<void>((resolve) => {
            navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
            setTimeout(resolve, 4000);
          });
        }
      }
    });

    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.getByText(/Offline mode active/i)).toBeVisible();
    await context.setOffline(false);
  });

  test('E2E-13 & E2E-14: Backup export, wipe, restore preview, and restore', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();
    await page.getByRole('button', { name: 'Open Settings' }).click();
    await page.getByRole('button', { name: 'Appearance' }).click();
    await page.getByLabel('Theme').selectOption('light');

    await page.getByRole('button', { name: 'Backup' }).click();
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Export Backup' }).click();
    const download = await downloadPromise;
    const path = await download.path();
    expect(path).toBeTruthy();

    // Wipe local data
    await page.getByRole('button', { name: 'Privacy' }).click();
    await page.getByRole('button', { name: 'Wipe Local Data' }).click();
    await page.getByRole('button', { name: 'Confirm Wipe' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Dismiss onboarding reopened after wipe
    const skipBtn = page.getByRole('button', { name: 'Skip setup' });
    if (await skipBtn.isVisible()) await skipBtn.click();

    // Import exported file
    await page.getByRole('button', { name: 'Backup' }).click();
    await page.getByTestId('backup-file-input').setInputFiles(path!);
    await expect(page.getByRole('dialog', { name: 'Restore Preview' })).toBeVisible();
    await expect(page.getByText('SHA-256 Checksum Verified')).toBeVisible();
    await page.getByRole('button', { name: 'Replace All' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });

  test('Command palette keyboard flow and accessibility (axe-core)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();

    // Check axe on Home
    const homeAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(homeAxe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // Ctrl+K opens palette
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Search & Command Center' })).toBeVisible();
    await page.getByLabel('Search commands').fill('Manual: Backup');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Offline User Manual' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Backup & Restore' })).toBeVisible();

    const manualAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(manualAxe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // About view check
    await page.getByRole('button', { name: 'About' }).first().click();
    await expect(page.getByRole('heading', { name: 'Synadex' })).toBeVisible();
    const aboutAxe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(aboutAxe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);
  });

  test('Responsive viewports have zero horizontal overflow', async ({ page }) => {
    const viewports = [
      { width: 360, height: 640 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1280, height: 720 },
      { width: 1440, height: 900 },
      { width: 2560, height: 1080 }
    ];
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();
    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(overflow, `Overflow detected at ${vp.width}x${vp.height}`).toBe(false);
    }
  });
});
