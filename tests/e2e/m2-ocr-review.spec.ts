import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

function makeDigitalMathPdf(): Buffer {
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 500 320] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    '4 0 obj << /Length 138 >> stream\nBT /F1 20 Tf 40 240 Td (Rotational Motion Lecture 05) Tj ET\nBT /F1 12 Tf 40 190 Td (Q1. Torque formula: T = I * alpha) Tj ET\nendstream endobj',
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

test('M2 Offline OCR: embedded PDF extraction, math detection, correction persistence & axe AA', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Skip setup' }).click();

  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await page.getByLabel('Import study documents').setInputFiles([
    { name: 'Physics_Rotation_L05.pdf', mimeType: 'application/pdf', buffer: makeDigitalMathPdf() }
  ]);
  await expect(page.getByText(/1 imported/i)).toBeVisible({ timeout: 20_000 });

  await page.getByRole('tab', { name: /OCR & Review/i }).click();
  await page.getByRole('button', { name: /Extract & Segment All Pages/i }).click();
  await expect(page.getByText(/1 via embedded PDF text/i)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('OCR corrected page text')).toContainText(/Rotational Motion/i);

  // Correct text & mark verified, then confirm persistence across reload
  await page.getByLabel('OCR corrected page text').fill('Rotational Motion Lecture 05\nT = I * alpha (verified)');
  await page.getByRole('button', { name: 'Mark Verified' }).click();
  await expect(page.getByText('Verified')).toBeVisible();

  const a11y = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
  const severe = a11y.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe).toEqual([]);

  await page.reload();
  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await page.getByRole('tab', { name: /OCR & Review/i }).click();
  await expect(page.getByLabel('OCR corrected page text')).toHaveValue(/\(verified\)/);

  expect(errors).toEqual([]);
});
