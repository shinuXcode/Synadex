import { test, expect } from '@playwright/test';

function makeMinimalTwoPagePdf(): Buffer {
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 420 260] /Contents 5 0 R /Resources << /Font << /F1 7 0 R >> >> >> endobj',
    '4 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 420 260] /Contents 6 0 R /Resources << /Font << /F1 7 0 R >> >> >> endobj',
    '5 0 obj << /Length 62 >> stream\nBT /F1 18 Tf 40 160 Td (Synadex Offline Proof - Page 1) Tj ET\nendstream endobj',
    '6 0 obj << /Length 65 >> stream\nBT /F1 18 Tf 40 160 Td (Reading Progress Saved - Page 2) Tj ET\nendstream endobj',
    '7 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj'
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

test('Phase 6 Live Proof: Offline PDF (progress reload), BYOC Conflict Resolver, 8-step Connect, Ink->Mistake & Screenshot Proof', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/');
  await page.getByRole('button', { name: 'Skip setup' }).click();

  // Dashboard NEET UG screenshot proof
  await page.getByRole('button', { name: 'Study Hub' }).first().click();
  await page.getByLabel('Select dashboard exam or school').selectOption('pack-neet-ug');
  await page.getByLabel('Select dashboard chart type').selectOption('radar');
  await expect(page.getByText(/Biology \(3 ch\)/i)).toBeVisible();
  await page.screenshot({ path: 'test-results/proof-dashboard-neet.png' });

  // Library -> PDF Reader live proof
  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await page.getByRole('tab', { name: /PDF Reader/i }).click();
  const pdfBuf = makeMinimalTwoPagePdf();
  await page.getByLabel('Upload PDF file').setInputFiles({
    name: 'synadex-proof.pdf',
    mimeType: 'application/pdf',
    buffer: pdfBuf
  });
  await expect(page.getByText('Page 1 / 2')).toBeVisible({ timeout: 15000 });
  await page.getByLabel('Search PDF text').fill('Progress');
  await page.getByRole('button', { name: 'Find' }).click();
  await expect(page.getByText(/Found "Progress" on page 2/i)).toBeVisible();
  await expect(page.getByText('Page 2 / 2')).toBeVisible();
  await page.screenshot({ path: 'test-results/proof-pdf-reader.png' });

  // Reload and confirm PDF page 2 reading progress persisted in SQLite WASM!
  await page.reload();
  await page.getByRole('button', { name: 'Library & Sync' }).first().click();
  await page.getByRole('tab', { name: /PDF Reader/i }).click();
  await expect(page.getByRole('button', { name: /Resume Page 2/i })).toBeVisible();
  await page.getByRole('button', { name: /Resume Page 2/i }).click();
  await expect(page.getByText('Page 2 / 2')).toBeVisible({ timeout: 15000 });

  // Connect 8-step wizard
  await page.getByRole('tab', { name: /^Connect$/i }).click();
  await expect(page.getByText(/Wizard Step 1 of 8/i)).toBeVisible();
  await page.getByRole('button', { name: 'Next Step' }).click();
  await expect(page.getByText(/Wizard Step 2 of 8/i)).toBeVisible();

  // BYOC Conflict Resolver (zero silent overwrite!)
  await page.getByRole('tab', { name: /BYOC & Sync/i }).click();
  await page.getByRole('button', { name: 'Test Conflict Detector' }).click();
  await expect(page.getByText('Needs Decision')).toBeVisible();
  await page.getByRole('button', { name: 'Keep Both' }).click();
  await expect(page.getByText('Resolved: keep-both')).toBeVisible();
  await page.screenshot({ path: 'test-results/proof-byoc-conflict.png' });

  // Freehand Ink -> attach to Mistake Notebook
  await page.getByRole('tab', { name: /Freehand Ink/i }).click();
  await page.getByLabel('Sketch title').fill('Kinematics Sketch');
  const canvas = page.locator('svg[style*="crosshair"]');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 40, box.y + 80);
  await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 40);
  await page.mouse.move(box.x + 240, box.y + 120);
  await page.mouse.up();
  await page.getByRole('button', { name: 'Save Sketch' }).click();

  await page.getByRole('button', { name: 'Practice & CBT' }).first().click();
  await page.getByRole('button', { name: 'Load Demo Fixtures' }).first().click();
  await expect(page.getByText(/thermodynamic state functions/i)).toBeVisible();
  await page.getByRole('button', { name: 'Start CBT Mock' }).click();
  await page.locator('.sx-cmd-item').first().click();
  await page.getByRole('button', { name: 'Submit Mock' }).click();
  await page.getByRole('tab', { name: /Mistakes/i }).click();
  await page.getByLabel('Attach saved ink sketch').first().selectOption({ label: 'Kinematics Sketch' });
  await expect(page.getByLabel('Attached sketch: Kinematics Sketch')).toBeVisible();
  await page.screenshot({ path: 'test-results/proof-mistake-ink.png' });

  expect(errors).toEqual([]);
});
