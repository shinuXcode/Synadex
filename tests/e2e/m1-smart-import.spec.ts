import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function makeLargeTwoPagePdf(padBytes = 1_650_000): Buffer {
  // Valid 2-page PDF padded via PDF comment stream > 1.6 MB to prove old 1.5 MB limit is removed.
  const padComment = `%${'P'.repeat(padBytes)}\n`;
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 420 260] /Contents 5 0 R /Resources << /Font << /F1 7 0 R >> >> >> endobj',
    '4 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 420 260] /Contents 6 0 R /Resources << /Font << /F1 7 0 R >> >> >> endobj',
    '5 0 obj << /Length 62 >> stream\nBT /F1 18 Tf 40 160 Td (Lecture 05 - Rotational Motion) Tj ET\nendstream endobj',
    '6 0 obj << /Length 64 >> stream\nBT /F1 18 Tf 40 160 Td (Torque Offline Reload - Page 2) Tj ET\nendstream endobj',
    '7 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj'
  ];
  let pdf = `%PDF-1.4\n${padComment}`;
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += obj + '\n';
  }
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]!).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

test('M1 Smart Document Import: >1.6 MB PDF + image + CSV, dedupe, persistent queue, offline reopen & axe AA', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Skip setup' }).click();

  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await expect(page.getByText('Smart Document Import & Class Notes')).toBeVisible();

  const pdfBuf = makeLargeTwoPagePdf();
  const csvBuf = Buffer.from('Day,Subject,Topic\nMonday,Physics,"Rotational Motion, L05"\nTuesday,Chemistry,Bonding\n');

  await page.getByLabel('Import study documents').setInputFiles([
    { name: 'Physics_Rotational_Motion_Lecture_05.pdf', mimeType: 'application/pdf', buffer: pdfBuf },
    { name: 'board-diagram.png', mimeType: 'image/png', buffer: TINY_PNG },
    { name: 'study-planner.csv', mimeType: 'text/csv', buffer: csvBuf }
  ]);

  await expect(page.getByText(/3 imported/i)).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText('Physics_Rotational_Motion_Lecture_05.pdf')).toBeVisible();
  await expect(page.getByText('Lecture 05')).toBeVisible();

  // Duplicate detection with DIFFERENT filename (same full-file SHA-256)
  await page.getByLabel('Import study documents').setInputFiles([
    { name: 'renamed-copy.pdf', mimeType: 'application/pdf', buffer: pdfBuf }
  ]);
  await expect(page.getByText(/1 duplicate skipped/i)).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText(/Class Notes Library \(3 \/ 3\)/i)).toBeVisible();

  // Open >1.6 MB PDF offline and move to page 2
  await page.getByRole('button', { name: 'Open Physics_Rotational_Motion_Lecture_05.pdf offline' }).click();
  await expect(page.getByText('Page 1 / 2')).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Next PDF page').click();
  await expect(page.getByText('Page 2 / 2')).toBeVisible();

  // Accessibility check on Class Notes view
  const a11y = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  const severe = a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe).toEqual([]);

  // Reload and confirm >1.6 MB PDF survives restart and resumes at page 2!
  await page.reload();
  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await expect(page.getByText('Physics_Rotational_Motion_Lecture_05.pdf')).toBeVisible();
  await expect(page.getByText('Page 2/2')).toBeVisible();
  await expect(page.getByText(/Processing Queue \(4 persisted\)/i)).toBeVisible();

  // Reopen the >1.6 MB PDF from OPFS/IDB vault after restart
  await page.getByRole('button', { name: 'Open Physics_Rotational_Motion_Lecture_05.pdf offline' }).click();
  await expect(page.getByText('Page 2 / 2')).toBeVisible({ timeout: 15_000 });

  expect(errors).toEqual([]);
});
