import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Phase 8 — Live Functional Audit (Light Mode + axe-core + Mocked Legal Crawler)', () => {
  test('verifies consent, mocked crawler -> staging -> approval -> Bank & Library, Manual Queue, Packs, Calendar & Dashboard widget', async ({ page }) => {
    test.setTimeout(60000);
    const errors: string[] = [];
    const unexpectedExternal: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // Catch-all registered FIRST (lowest priority in Playwright LIFO order)
    await page.route('**/*', async (route) => {
      const url = route.request().url();
      if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost') || url.startsWith('data:') || url.startsWith('blob:')) {
        await route.continue();
        return;
      }
      unexpectedExternal.push(url);
      await route.abort();
    });
    // Mock legal public APIs deterministically (registered AFTER catch-all so they take priority)
    await page.route('https://openlibrary.org/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({
          docs: [
            { key: '/works/OL9999W', title: 'Open University Physics Companion', author_name: ['A. Educator'], first_publish_year: 2022 }
          ]
        })
      });
    });
    await page.route('https://opentdb.com/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({
          results: [
            {
              category: 'Science: Physics',
              type: 'multiple',
              difficulty: 'easy',
              question: 'What is the SI unit of &quot;energy&quot;?',
              correct_answer: 'Joule',
              incorrect_answers: ['Newton', 'Watt', 'Pascal']
            }
          ]
        })
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();

    // Switch to Light Mode
    await page.getByRole('button', { name: 'Settings' }).first().click();
    await page.getByRole('button', { name: /Appearance/i }).first().click();
    await page.getByLabel('Theme').selectOption('light');

    // Open Discovery & Calendar
    await page.getByRole('button', { name: 'Discovery & Cal' }).first().click();
    await expect(page.getByRole('heading', { name: 'Discovery & Calendar' })).toBeVisible();

    // 1. Default disabled mode blocks crawl (0 requests)
    await page.getByRole('button', { name: 'Run Crawl Now' }).click();
    await expect(page.getByText(/Crawler is disabled/i).first()).toBeVisible();
    expect(unexpectedExternal).toEqual([]);

    // 2. Ask Every Time -> Consent modal -> Allow & Crawl with mocked Open Library + Open Trivia DB
    await page.getByLabel('Discovery permission mode').selectOption('ask_every_time');
    await page.getByLabel('Crawl schedule').selectOption('daily');
    await page.getByRole('button', { name: 'Run Crawl Now' }).click();
    await expect(page.getByText(/Permission Required — Run Exam Crawler/i)).toBeVisible();
    await page.getByRole('button', { name: /Allow & Crawl/i }).click();
    await expect(page.getByText(/Staged 1 Qs & 3 books\/links/i).first()).toBeVisible();

    // Light Mode + axe-core check on Auto Crawler tab
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(200);
    await page.screenshot({ path: 'test-results/proof-p8-audit-crawler.png' });
    const axeCrawler = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeCrawler.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // 3. Check Study Hub Resource Updates widget reflects staged counts LIVE
    await page.getByRole('button', { name: 'Study Hub' }).first().click();
    const widget = page.locator('div', { hasText: /Resource Updates \(REQ-053\)/i }).filter({ hasText: /Staged Qs/i }).first();
    await expect(widget).toContainText('1');
    await expect(widget).toContainText('3');

    // 4. Approve All staged questions & books -> verify in Practice & Library
    await page.getByRole('button', { name: 'Discovery & Cal' }).first().click();
    await page.getByRole('button', { name: /Approve All → Question Bank/i }).click();
    await page.getByRole('button', { name: /Approve All → Library Books/i }).click();
    await expect(page.getByText(/No staged questions/i)).toBeVisible();
    await expect(page.getByText(/No staged books or links/i)).toBeVisible();

    // 5. Manual Discovery Queue: reject javascript: URL -> stage valid -> approve
    await page.getByRole('tab', { name: /Manual Queue/i }).click();
    await page.getByLabel('Resource title').fill('Bad Link');
    await page.getByLabel('Source URL').fill('javascript:alert(1)');
    await page.getByRole('button', { name: /Stage Item/i }).click();
    await expect(page.getByText(/valid http:\/\/ or https:\/\//i).first()).toBeVisible();
    await page.getByLabel('Resource title').fill('NCERT Physics Part 1 PDF Notice');
    await page.getByLabel('Source URL').fill('https://ncert.nic.in/textbook.php');
    await page.getByRole('button', { name: /Stage Item/i }).click();
    await expect(page.getByText('Pending Review')).toBeVisible();
    await page.getByRole('button', { name: /^Approve$/i }).click();
    await expect(page.getByText('Approved', { exact: true })).toBeVisible();

    // 6. Expanded Packs: install NEET PG -> activeExam must NOT silently jump away from JEE Main!
    await page.getByRole('tab', { name: /Expanded Packs/i }).click();
    await page.getByLabel('Search expanded exam packs').fill('NEET PG');
    await page.getByRole('button', { name: 'Install Pack' }).click();
    await expect(page.getByText(/Added NEET PG structure/i).first()).toBeVisible();
    await expect(page.getByText(/Phase 8 · Active: JEE Main/i)).toBeVisible();

    // 7. Exam Calendar: reject bad URL -> add -> edit -> remind -> verify Export .ics & countdown badge + axe-core
    await page.getByRole('tab', { name: /Exam Calendar/i }).click();
    await page.getByLabel('Exam name').fill('GATE CS 2027');
    await page.getByLabel('Date').fill('2027-02-06');
    await page.getByLabel('Official URL').fill('not-a-valid-url');
    await page.getByRole('button', { name: /Add Event/i }).click();
    await expect(page.getByText(/must start with http:\/\/ or https:\/\//i).first()).toBeVisible();
    await page.getByLabel('Official URL').fill('https://gate2027.example.org');
    await page.getByRole('button', { name: /Add Event/i }).click();
    await expect(page.getByText('GATE CS 2027')).toBeVisible();
    await expect(page.getByText('Source Linked')).toBeVisible();
    await expect(page.getByRole('button', { name: /Export \.ics/i })).toBeVisible();
    await page.getByRole('button', { name: 'Edit calendar event' }).click();
    await page.getByLabel('Exam name').fill('GATE CS 2027 (Updated)');
    await page.getByRole('button', { name: /Update Event/i }).click();
    await expect(page.getByText('GATE CS 2027 (Updated)')).toBeVisible();
    await page.getByRole('button', { name: 'Remind' }).click();
    await expect(page.getByText(/Added reminder to Notifications Center/i).first()).toBeVisible();
    await page.screenshot({ path: 'test-results/proof-p8-audit-calendar.png' });

    const axeCal = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(axeCal.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')).toEqual([]);

    // 8. Verify approved Question landed in Practice Question Bank & approved Book in Library Books
    await page.getByRole('button', { name: 'Practice & CBT' }).first().click();
    await expect(page.getByText(/SI unit of "energy"/i)).toBeVisible();

    await page.getByRole('button', { name: 'Library & Sync' }).first().click();
    await page.getByRole('tab', { name: /Books & Refs/i }).click();
    await expect(page.getByText(/Open University Physics Companion/i)).toBeVisible();

    expect(unexpectedExternal).toEqual([]);
    expect(errors).toEqual([]);
  });
});
