import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

const SHOWCASE_DIR = path.resolve(process.cwd(), 'apps/showcase');

const EXPECTED_PAGES = [
  'index.html',
  'features.html',
  'download.html',
  'exams.html',
  'focus-shield.html',
  'ai-learning.html',
  'snotee.html',
  'connect.html',
  'byoc.html',
  'privacy.html',
  'docs.html',
  'manual.html',
  'roadmap.html',
  'changelog.html',
  'open-source.html',
  'about.html',
  'faq.html',
  'contact.html'
];

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

let server: http.Server;
let baseUrl = '';

test.describe('Phase 10 — 18-Page Showcase Website & Interactive Demos', () => {
  test.beforeAll(async () => {
    server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const safeRel = path.normalize(urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, ''));
      const fullPath = path.join(SHOWCASE_DIR, safeRel);
      if (!fullPath.startsWith(SHOWCASE_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  test.afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  });

  test('verifies all 18 pages, SEO files, internal links, and zero console errors', async ({ page }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });

    // Check sitemap.xml & robots.txt
    const sitemapRes = await page.request.get(`${baseUrl}/sitemap.xml`);
    expect(sitemapRes.status()).toBe(200);
    const sitemapText = await sitemapRes.text();
    expect((sitemapText.match(/<url>/g) || []).length).toBe(18);

    const robotsRes = await page.request.get(`${baseUrl}/robots.txt`);
    expect(robotsRes.status()).toBe(200);
    expect(await robotsRes.text()).toContain('Sitemap:');

    for (const file of EXPECTED_PAGES) {
      const res = await page.goto(`${baseUrl}/${file}`, { waitUntil: 'load' });
      expect(res?.status(), `${file} HTTP status`).toBe(200);
      await expect(page.locator('title')).not.toBeEmpty();
      expect(await page.locator('meta[name="description"]').getAttribute('content')).toBeTruthy();
      expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBeTruthy();
      const ogImg = await page.locator('meta[property="og:image"]').getAttribute('content');
      expect(ogImg).toMatch(/^https?:\/\//);

      // Check internal links resolve
      const hrefs = await page.locator('a[href^="./"]').evaluateAll((els) => els.map((e) => e.getAttribute('href') || ''));
      for (const href of new Set(hrefs)) {
        const target = href.replace(/^\.\//, '').split('#')[0];
        if (!target) continue;
        const check = await page.request.get(`${baseUrl}/${target}`);
        expect(check.status(), `${file} -> ${href}`).toBe(200);
      }
    }

    // Check JSON-LD on index.html
    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'load' });
    const ldRaw = await page.locator('script[type="application/ld+json"]').textContent();
    const ld = JSON.parse(ldRaw || '{}');
    expect(ld['@type']).toBe('SoftwareApplication');
    expect(ld.offers?.price).toBe('0');

    expect(errors).toEqual([]);
  });

  test('exercises all interactive demos, screenshots, axe-core AA, and 360px mobile overflow', async ({ page }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });

    // Force Dark Mode screenshot + axe-core
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.screenshot({ path: 'test-results/proof-p10-dark-home.png' });
    const axeDark = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeDark.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // 3D hero pointer reaction
    const stageBox = await page.locator('[data-hero-stage]').boundingBox();
    expect(stageBox).not.toBeNull();
    const beforeTf = await page.locator('[data-hero-stack]').evaluate((el) => getComputedStyle(el).transform);
    await page.mouse.move(stageBox!.x + stageBox!.width * 0.8, stageBox!.y + stageBox!.height * 0.25);
    await page.waitForTimeout(250);
    const afterTf = await page.locator('[data-hero-stack]').evaluate((el) => getComputedStyle(el).transform);
    expect(afterTf).not.toBe(beforeTf);

    // Toggle to Light Mode + verify persistence across reload + theme-color sync
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0f0f0e');
    await page.getByRole('button', { name: 'Light Mode' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#f6f3ec');
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    // Interactive Dashboard Demo
    await page.locator('[data-dash-exam]').selectOption('neet-ug');
    await expect(page.locator('[data-dash-bars]')).toContainText('Biology');

    // Focus Timer Demo
    await page.locator('[data-focus-mode]').selectOption('60');
    await expect(page.locator('[data-focus-display]')).toHaveText('01:00');
    await page.getByRole('button', { name: 'Start Demo' }).click();
    await page.waitForTimeout(1150);
    await page.getByRole('button', { name: 'Pause' }).click();
    const afterTick = await page.locator('[data-focus-display]').textContent();
    expect(afterTick).not.toBe('01:00');
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page.locator('[data-focus-display]')).toHaveText('01:00');

    // Planner Reschedule Demo (live count + preview + apply + undo)
    await expect(page.locator('[data-planner-count]')).toHaveText('1/2 complete');
    await page.getByRole('button', { name: 'Preview Auto-Reschedule Diff' }).click();
    await expect(page.locator('[data-planner-note]')).toContainText('0 DB rows touched');
    await page.getByRole('button', { name: 'Apply Preview' }).click();
    await expect(page.locator('[data-planner-note]')).toContainText('Preview applied in memory only');
    await page.getByRole('button', { name: 'Undo Preview' }).click();
    await expect(page.locator('[data-planner-note]')).toContainText('Reverted preview');

    // KG Node Inspector
    await page.getByRole('button', { name: 'Formula' }).click();
    await expect(page.locator('[data-kg-info]')).toContainText('[M,L,T,I,Θ]');

    // Architecture Layer Explorer
    await page.getByRole('button', { name: /3\. Local-First Persistence/ }).click();
    await expect(page.locator('[data-arch-out]')).toContainText('Never dual-write');

    // Expandable debounced site search
    const search = page.locator('[data-site-search]');
    await search.fill('snotee');
    await page.waitForTimeout(260);
    await expect(page.locator('[data-search-results]')).toContainText('Snotee Bridge');
    await page.keyboard.press('Escape');

    // Ensure lazy screenshots load cleanly after scrolling into view
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(450);
    const brokenImgs = await page.locator('img').evaluateAll((imgs) =>
      imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.getAttribute('src'))
    );
    expect(brokenImgs).toEqual([]);

    // Ensure all reveals visible, scroll back to top so sticky header renders cleanly at top of full-page capture
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/proof-p10-light-home-full.png', fullPage: true });
    await page.screenshot({ path: 'test-results/proof-p10-light-home.png' });
    const axeLight = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeLight.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // features.html
    await page.goto(`${baseUrl}/features.html`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: 'test-results/proof-p10-light-features.png', fullPage: true });
    const axeFeat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeFeat.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // exams.html filter
    await page.goto(`${baseUrl}/exams.html`, { waitUntil: 'networkidle' });
    await page.locator('[data-exam-filter]').selectOption('medical');
    await expect(page.getByText('NEET UG & NEET PG')).toBeVisible();
    await expect(page.getByText('JEE Main & Advanced')).toBeHidden();

    // download.html device & platform selectors
    await page.goto(`${baseUrl}/download.html`, { waitUntil: 'networkidle' });
    await page.locator('[data-device-select]').selectOption('low-ram');
    await expect(page.locator('[data-device-out]')).toContainText('194.5 KB');
    await page.locator('[data-platform-select]').selectOption('desktop');
    await expect(page.locator('[data-platform-out]')).toContainText('Phase 11A');

    // byoc.html integration explorer filter
    await page.goto(`${baseUrl}/byoc.html`, { waitUntil: 'networkidle' });
    await page.locator('[data-integration-filter]').selectOption('pending');
    await expect(page.getByText('Snotee Adapter (REQ-160)')).toBeVisible();
    await expect(page.getByText('SQLite WASM OPFS Worker')).toBeHidden();

    // Mobile 360x640 overflow checks across key pages
    await page.setViewportSize({ width: 360, height: 640 });
    for (const file of ['index.html', 'features.html', 'byoc.html', 'roadmap.html', 'download.html']) {
      await page.goto(`${baseUrl}/${file}`, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
      expect(overflow, `${file} horizontal overflow at 360px`).toBe(false);
    }
    await page.goto(`${baseUrl}/index.html`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: 'test-results/proof-p10-mobile-home.png' });

    expect(errors).toEqual([]);
  });
});
