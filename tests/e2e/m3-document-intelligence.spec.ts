import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function makeLecturePdf(): Buffer {
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 540 400] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    [
      '4 0 obj << /Length 420 >> stream',
      'BT /F1 14 Tf 36 360 Td (Subject: Physics) Tj ET',
      'BT /F1 14 Tf 36 338 Td (Chapter: Rotational Motion) Tj ET',
      'BT /F1 12 Tf 36 314 Td (Lecture 05) Tj ET',
      'BT /F1 11 Tf 36 286 Td (Definition: Torque equals rate of change of angular momentum.) Tj ET',
      'BT /F1 11 Tf 36 254 Td (Q1. Calculate force on a 2 kg mass at 10 m/s^2.) Tj ET',
      'BT /F1 11 Tf 36 234 Td (A) 10 N  B) 20 N  C) 30 N  D) 40 N) Tj ET',
      'BT /F1 11 Tf 36 212 Td (Solution: F = ma = 20 N.) Tj ET',
      'BT /F1 11 Tf 36 192 Td (Answer: B) Tj ET',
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

test('M3 Document Intelligence: one lecture PDF produces hidden-answer questions & source-linked theory', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Skip setup' }).click();

  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await page.getByLabel('Import study documents').setInputFiles([
    { name: 'Physics_Rotational_Motion_Lecture_05.pdf', mimeType: 'application/pdf', buffer: makeLecturePdf() }
  ]);
  await expect(page.getByText(/1 imported/i)).toBeVisible({ timeout: 20_000 });

  await page.getByRole('tab', { name: /OCR & Review/i }).click();
  await page.getByRole('button', { name: /Extract & Segment All Pages/i }).click();
  await expect(page.getByText(/1 via embedded PDF text/i)).toBeVisible({ timeout: 20_000 });

  await page.getByRole('tab', { name: /Intelligence/i }).click();
  await page.getByRole('button', { name: /Analyze & Extract Lecture/i }).click();
  await expect(page.getByText(/1 question\(s\)/i)).toBeVisible({ timeout: 15_000 });

  // Answer & solution MUST be hidden before clicking Reveal Answer
  await expect(page.getByText(/Teacher Explanation:/i)).toHaveCount(0);
  await page.getByRole('button', { name: /Reveal Answer/i }).click();
  await expect(page.getByText(/Teacher Explanation:/i)).toBeVisible();

  await page.getByRole('tab', { name: /Theory & Formulas/i }).click();
  await expect(page.getByText(/rate of change of angular momentum/i)).toBeVisible();

  const a11y = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  const severe = a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe).toEqual([]);

  // Confirm persistence across reload
  await page.reload();
  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await page.getByRole('tab', { name: /Intelligence/i }).click();
  await expect(page.getByText(/Lecture 05 · Q1/i)).toBeVisible();

  expect(errors).toEqual([]);
});
