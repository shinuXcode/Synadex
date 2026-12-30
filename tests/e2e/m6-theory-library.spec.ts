import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function makeCompleteLecturePdf(): Buffer {
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 540 420] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    [
      '4 0 obj << /Length 420 >> stream',
      'BT /F1 14 Tf 36 380 Td (Subject: Physics) Tj ET',
      'BT /F1 14 Tf 36 356 Td (Chapter: Rotational Motion) Tj ET',
      'BT /F1 12 Tf 36 334 Td (Lecture 05) Tj ET',
      'BT /F1 11 Tf 36 300 Td (Definition: Torque is the turning effect of force.) Tj ET',
      'BT /F1 11 Tf 36 278 Td (Formula: tau = I * alpha) Tj ET',
      'BT /F1 11 Tf 36 244 Td (Q1. Calculate torque for I = 2 and alpha = 5.) Tj ET',
      'BT /F1 11 Tf 36 224 Td (A) 5 N  B) 10 N  C) 15 N  D) 20 N) Tj ET',
      'BT /F1 11 Tf 36 200 Td (Answer: B) Tj ET',
      'endstream endobj'
    ].join('\n'),
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj'
  ];
  let pdf = '%PDF-1.4\n';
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

test('M6 v1.0 Gate: one uploaded PDF populates Class Notes, Question Bank, Theory Library & FSRS cards automatically', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Skip setup' }).click();

  // M1: Class Notes import
  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await page.getByLabel('Import study documents').setInputFiles([
    { name: 'Physics_Rotational_Motion_Lecture_05.pdf', mimeType: 'application/pdf', buffer: makeCompleteLecturePdf() }
  ]);
  await expect(page.getByText(/1 imported/i)).toBeVisible({ timeout: 20_000 });

  // M2: OCR & Review
  await page.getByRole('tab', { name: /OCR & Review/i }).click();
  await page.getByRole('button', { name: /Extract & Segment All Pages/i }).click();
  await expect(page.getByText(/1 via embedded PDF text/i)).toBeVisible({ timeout: 20_000 });

  // M3: Document Intelligence
  await page.getByRole('tab', { name: /Intelligence/i }).click();
  await page.getByRole('button', { name: /Analyze & Extract Lecture/i }).click();
  await expect(page.getByText(/1 question\(s\)/i)).toBeVisible({ timeout: 15_000 });

  // M4: Sync Question Bank first so M6 links related questions
  await page.getByRole('button', { name: 'Practice & CBT' }).first().click();
  await page.getByRole('tab', { name: /Auto Bank/i }).click();
  await page.getByRole('button', { name: /Sync Extracted Lectures/i }).click();
  await expect(page.getByText(/1 added/i)).toBeVisible({ timeout: 15_000 });

  // M6: Theory Library & Formula Sheets
  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await page.getByRole('tab', { name: /Theory Library/i }).click();
  await expect(page.getByText(/Physics → Rotational Motion/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Torque is the turning effect of force/i)).toBeVisible();

  // Formula sheet tab
  await page.getByRole('tab', { name: /Formula Sheets/i }).click();
  await expect(page.getByText(/Formula Sheet/i)).toBeVisible();

  // Generate idempotent FSRS revision cards
  await page.getByRole('button', { name: /Generate Revision Cards/i }).click();
  await expect(page.getByText(/FSRS revision cards synced/i)).toBeVisible({ timeout: 15_000 });

  const a11y = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  const severe = a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe).toEqual([]);

  expect(errors).toEqual([]);
});
