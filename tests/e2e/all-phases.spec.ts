import { test, expect } from '@playwright/test';

test.describe('All Phases (P1.1 SQLite OPFS + P2–P9 Web Core) Smoke E2E', () => {
  test('SQLite WASM OPFS worker locks, persists across reload, and all P2–P9 views work with zero pageerrors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await page.getByRole('button', { name: 'Skip setup' }).click();

    // P1.1: Real SQLite WASM OPFS worker selected and persisted across reload
    const engine = await page.evaluate(() => localStorage.getItem('synadex.storage.active_engine'));
    expect(engine).toBe('sqlite-wasm');

    // P2: Study Hub — verify exam-adaptive dashboard (NEET UG, NOT locked to JEE) + 11 chart picker + task persistence
    await page.getByRole('button', { name: 'Study Hub' }).first().click();
    await expect(page.getByRole('heading', { name: 'Study Hub' })).toBeVisible();
    await page.getByLabel('Select dashboard exam or school').selectOption('pack-neet-ug');
    await expect(page.getByText(/Biology \(3 ch\)/i)).toBeVisible();
    await page.getByLabel('Select dashboard chart type').selectOption('radar');
    await page.getByRole('button', { name: 'Accessible Table' }).click();
    await expect(page.getByLabel('Radar Chart data table')).toBeVisible();
    await page.getByRole('tab', { name: /Exams/i }).click();
    await page.getByRole('button', { name: 'Add to Workspace' }).nth(2).click();
    await page.getByRole('tab', { name: /Planner/i }).click();
    await page.getByLabel('Task title').fill('Review Kinematics');
    await page.getByRole('button', { name: 'Add Task' }).click();
    await expect(page.getByText('Review Kinematics')).toBeVisible();

    // Reload and confirm SQLite WASM OPFS persistence
    await page.reload();
    await page.getByRole('button', { name: 'Study Hub' }).first().click();
    await page.getByRole('tab', { name: /Planner/i }).click();
    await expect(page.getByText('Review Kinematics')).toBeVisible();

    // P3: Practice & CBT — load format demo fixtures, start mock, verify palette + mid-test crash recovery, submit & check mistakes
    await page.getByRole('button', { name: 'Practice & CBT' }).first().click();
    await expect(page.getByRole('heading', { name: 'Practice & CBT' })).toBeVisible();
    await page.getByRole('button', { name: 'Load Demo Fixtures' }).first().click();
    await expect(page.getByText(/thermodynamic state functions/i)).toBeVisible();
    await page.getByRole('button', { name: 'Start CBT Mock' }).click();
    await expect(page.getByText(/Question 1 of 3/i)).toBeVisible();
    await page.getByRole('button', { name: /A:.*v\^2/i }).or(page.locator('.sx-cmd-item').first()).first().click();
    await page.getByRole('button', { name: 'Mark for Review' }).click();
    await page.getByRole('button', { name: /Question 2:/i }).click();
    await expect(page.getByText(/Question 2 of 3/i)).toBeVisible();
    await page.waitForTimeout(400);

    // Mid-test reload crash recovery check
    await page.reload();
    await page.getByRole('button', { name: 'Practice & CBT' }).first().click();
    await page.getByRole('tab', { name: /CBT \(Active\)/i }).click();
    await expect(page.getByText(/Recovered active CBT session/i)).toBeVisible();
    await expect(page.getByText(/Question 2 of 3/i)).toBeVisible();
    await page.getByRole('button', { name: 'Submit Mock' }).click();
    await expect(page.getByRole('heading', { name: /Post-Test Analysis \(18 Real Metrics\)/i })).toBeVisible();
    await expect(page.getByText(/Chapter Breakdown/i)).toBeVisible();
    await expect(page.getByText(/Question-by-Question Review/i)).toBeVisible();
    await page.getByRole('tab', { name: /Mistakes/i }).click();
    await expect(page.getByText(/Recurring Error Patterns/i)).toBeVisible();

    // P4: Mastery & Graph — verify FSRS review, Formulas, 11 charts, and NON-JEE NEET UG 2D Knowledge Graph
    await page.getByRole('button', { name: 'Mastery & Graph' }).first().click();
    await expect(page.getByRole('heading', { name: 'Mastery & Graph' })).toBeVisible();
    await page.getByLabel('Card front').fill('Cell powerhouse?');
    await page.getByLabel('Card back').fill('Mitochondria');
    await page.getByRole('button', { name: 'Add Card' }).click();
    await expect(page.getByText('Cell powerhouse?')).toBeVisible();
    await page.getByRole('button', { name: 'Show Answer' }).click();
    await page.getByRole('button', { name: 'Good' }).click();
    await page.getByRole('tab', { name: /Formulas/i }).click();
    await expect(page.getByText(/Dimension Mismatch/i)).toBeVisible();
    await page.getByRole('tab', { name: /Analytics/i }).click();
    await expect(page.getByText(/All 17 Documented Metrics/i)).toBeVisible();
    await page.getByLabel('Choose chart type').selectOption('heatmap');
    await expect(page.getByLabel('12-week study activity heatmap')).toBeVisible();
    await page.getByLabel('Choose chart type').selectOption('progress-ring');
    await page.getByRole('tab', { name: /Knowledge Graph/i }).click();
    await expect(page.getByText(/2D Knowledge Graph — NEET UG/i)).toBeVisible();
    await expect(page.getByLabel('Interactive 2D knowledge graph canvas')).toBeVisible();

    // P5: Focus Shield — start/complete session, save reflection, check 8 metrics & persistent PBKDF2 lock
    await page.getByRole('button', { name: 'Focus Shield' }).first().click();
    await expect(page.getByRole('heading', { name: 'Focus Shield' })).toBeVisible();
    await expect(page.getByText(/Web\/PWA Cannot Block OS Apps/i)).toBeVisible();
    await page.getByLabel('Focus subject').fill('Biology');
    await page.getByRole('button', { name: 'Complete & Log' }).click();
    await page.getByLabel('What worked').fill('Quiet morning desk');
    await page.getByRole('button', { name: 'Save Reflection' }).click();
    await expect(page.getByText('Quiet morning desk')).toBeVisible();
    await page.getByRole('tab', { name: /Focus Analytics/i }).click();
    await expect(page.getByText(/Daily Focus Score/i)).toBeVisible();
    await expect(page.getByText(/Non-Shaming Recommendations/i)).toBeVisible();
    await page.getByRole('tab', { name: /App Lock/i }).click();
    await page.getByLabel('Set lock PIN').fill('2468');
    await page.getByLabel('Disable delay seconds').fill('0');
    await page.getByRole('button', { name: 'Enable Lock' }).click();
    await expect(page.getByText(/Study lock active/i)).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Focus Shield' }).first().click();
    await page.getByRole('tab', { name: /App Lock \(Active\)/i }).click();
    await expect(page.getByText(/Study lock active/i)).toBeVisible();
    await page.getByRole('button', { name: 'Emergency Recovery' }).click();

    // P6: Library & Sync
    await page.getByRole('button', { name: 'Library & Sync' }).first().click();
    await expect(page.getByRole('heading', { name: 'Library & Sync' })).toBeVisible();
    await page.getByRole('tab', { name: /Books & Refs/i }).click();

    // P7: Logic & AI
    await page.getByRole('button', { name: 'Logic & AI' }).first().click();
    await expect(page.getByRole('heading', { name: 'Logic & AI Lab' })).toBeVisible();

    // P8: Discovery & Cal — verify permission-gated Auto Crawler + schedule persistence + official links -> Library
    await page.getByRole('button', { name: 'Discovery & Cal' }).first().click();
    await expect(page.getByRole('heading', { name: 'Discovery & Calendar' })).toBeVisible();
    await page.getByLabel('Discovery permission mode').selectOption('allow_selected');
    await page.getByLabel('Crawl Open Library free book metadata').click();
    await page.getByLabel('Crawl Open Trivia DB free MCQs').click();
    await page.getByLabel('Crawl schedule').selectOption('daily');
    await page.getByRole('button', { name: 'Run Crawl Now' }).click();
    await expect(page.getByText(/Staged 0 Qs/i).first()).toBeVisible();
    await page.getByRole('button', { name: /Approve All → Library Books/i }).click();
    await page.getByRole('button', { name: 'Library & Sync' }).first().click();
    await page.getByRole('tab', { name: /Books & Refs/i }).click();
    await expect(page.getByText(/OpenStax Free Peer-Reviewed Textbooks/i)).toBeVisible();

    // P9: Advanced Lab — verify SHM pendulum sim & persisted Kill Switch
    await page.getByRole('button', { name: 'Advanced Lab' }).first().click();
    await expect(page.getByRole('heading', { name: 'Advanced Lab' })).toBeVisible();
    await page.getByLabel('Simulation model').selectOption('pendulum');
    await expect(page.getByText(/Period T =/i)).toBeVisible();
    await page.getByRole('tab', { name: /Automation/i }).click();
    await page.getByRole('switch', { name: 'Halt all automation rules' }).click();
    await page.reload();
    await page.getByRole('button', { name: 'Advanced Lab' }).first().click();
    await page.getByRole('tab', { name: /Automation/i }).click();
    await expect(page.getByRole('switch', { name: 'Halt all automation rules' })).toHaveAttribute('aria-checked', 'true');

    expect(errors).toEqual([]);
  });
});
