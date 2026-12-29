// Dedicated Web Worker for RFC-4180 CSV / JSON / Markdown bulk question import parsing.
// Keeps 10k+ row parsing off the main React thread for responsive UI.
import { parseQuestionsBulk, type QuestionRecord } from './domains';

export type ImportFormat = 'json' | 'csv' | 'markdown';

export interface BulkImportWorkerRequest {
  type: 'parse';
  id: number;
  format: ImportFormat;
  raw: string;
  existingStems?: string[];
}

export interface BulkImportWorkerResponse {
  type: 'result' | 'error';
  id: number;
  valid: QuestionRecord[];
  errors: string[];
  duplicates: number;
  duplicateStems: string[];
}

self.addEventListener('message', (event: MessageEvent<BulkImportWorkerRequest>) => {
  const req = event.data;
  if (!req || req.type !== 'parse' || typeof req.id !== 'number') return;

  const post = (res: BulkImportWorkerResponse) => {
    (self as unknown as { postMessage(message: BulkImportWorkerResponse): void }).postMessage(res);
  };

  try {
    const result = parseQuestionsBulk(req.raw, req.format, req.existingStems);
    post({
      type: 'result',
      id: req.id,
      valid: result.valid,
      errors: result.errors,
      duplicates: result.duplicates,
      duplicateStems: result.duplicateStems
    });
  } catch (err) {
    post({
      type: 'error',
      id: req.id,
      valid: [],
      errors: [err instanceof Error ? err.message : String(err)],
      duplicates: 0,
      duplicateStems: []
    });
  }
});
