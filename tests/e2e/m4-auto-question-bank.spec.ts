import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function makeLecturePdf(): Buffer {
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 540 360] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    [
      '4 0 obj << /Length 310 >> stream',
      'BT /F1 14 Tf 36 320 Td (Subject: Physics) Tj ET',
      'BT /F1 14 Tf 36 298 Td (Chapter: Rotational Motion) Tj ET',
      'BT /F1 12 Tf 36 274 Td (Lecture 05) Tj ET',
      'BT /F1 11 Tf 36 240 Td (Q1. Calculate force on a 2 kg mass at 10 m/s^2.) Tj ET',
      'BT /F1 11 Tf 36 220 Td (A) 10 N  B) 20 N  C) 30 N  D) 40 N) Tj ET',
      'BT /F1 11 Tf 36 196 Td (Answer: B) Tj ET',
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

test('M4 Auto Question Bank: sync extracted lecture -> Chapter->Lecture hierarchy -> launch CBT practice', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Skip setup' }).click();

  // M1 -> M2 -> M3 pipeline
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

  // M4: Sync into Auto Bank & practise without manual entry
  await page.getByRole('button', { name: 'Practice & CBT' }).first().click();
  await page.getByRole('tab', { name: /Auto Bank/i }).click();
  await page.getByRole('button', { name: /Sync Extracted Lectures/i }).click();
  await expect(page.getByText(/1 added/i)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/Physics → Rotational Motion/i)).toBeVisible();
  await expect(page.getByText(/Answer Hidden/i)).toBeVisible();

  // Equation input pad opens and previews math
  await page.getByRole('button', { name: /Equation Input Pad/i }).click();
  await page.getByRole('button', { name: 'Insert a/b' }).click();
  await expect(page.getByLabel('Equation LaTeX input')).toHaveValue(/\\frac/);

  const a11y = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  const severe = a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe).toEqual([]);

  // Launch CBT directly from extracted lecture
  await page.getByRole('button', { name: /Practise Lecture/i }).click();
  await expect(page.getByText(/Question 1 of 1/i)).toBeVisible();
  await expect(page.getByText(/Calculate force on a 2 kg mass/i)).toBeVisible();

  expect(errors).toEqual([]);
});
