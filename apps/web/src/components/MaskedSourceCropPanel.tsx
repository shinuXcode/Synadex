import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { listOcrPagesForDocument } from '@synadex/core/ocr';
import { detectAnswerMaskRegions } from '@synadex/core/practice';
import { openDefaultBlobStore } from '@synadex/database';
import { Badge, StateError, StateLoading } from '@synadex/ui';
import { useAppStore } from '../store';

interface PdfPageProxyLike {
  getViewport(opts: { scale: number }): { width: number; height: number };
  render(opts: { canvasContext: CanvasRenderingContext2D; viewport: { width: number; height: number } }): { promise: Promise<void> };
}

interface PdfDocProxyLike {
  numPages: number;
  getPage(n: number): Promise<PdfPageProxyLike>;
  destroy?: () => void;
}

interface MaskedSourceCropPanelProps {
  documentId: string;
  pageNumber: number;
  masked: boolean;
  questionNumber?: string;
}

/**
 * Renders an original lecture PDF/image page from content-addressed offline storage.
 * When `masked` is true (Practice Mode before submission), paints opaque redaction
 * masks over every detected answer, solution, explanation, or hint bounding box.
 */
export function MaskedSourceCropPanel({
  documentId,
  pageNumber,
  masked,
  questionNumber
}: MaskedSourceCropPanelProps) {
  const adapter = useAppStore((s) => s.adapter);
  const activeWorkspaceId = useAppStore((s) => s.activeWorkspaceId);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [maskCount, setMaskCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let pdf: PdfDocProxyLike | null = null;

    void (async () => {
      if (!adapter || !canvasRef.current) return;
      setLoading(true);
      setError(null);
      try {
        const doc = await adapter.getDocument(documentId);
        if (!doc) throw new Error('Source lecture document was removed.');
        const bs = await openDefaultBlobStore();
        const stored = await bs.get(doc.storage_key);
        if (!stored) throw new Error('Source binary unavailable offline.');

        const ocrPages = await listOcrPagesForDocument(adapter, documentId, activeWorkspaceId);
        const pageMeta = ocrPages.find((p) => p.pageNumber === pageNumber);
        const boxes = masked && pageMeta ? detectAnswerMaskRegions(pageMeta.regions, questionNumber) : [];
        if (cancelled) return;
        setMaskCount(boxes.length);

        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        if (doc.doc_kind === 'pdf') {
          const pdfjs = await import('pdfjs-dist');
          const workerUrlMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
          pdfjs.GlobalWorkerOptions.workerSrc = workerUrlMod.default;
          const copy = new Uint8Array(stored.bytes.byteLength);
          copy.set(stored.bytes);
          pdf = (await pdfjs.getDocument({ data: copy }).promise) as unknown as PdfDocProxyLike;
          const page = await pdf.getPage(Math.max(1, Math.min(pdf.numPages, pageNumber)));
          const vp = page.getViewport({ scale: 1.05 });
          canvas.width = vp.width;
          canvas.height = vp.height;
          await page.render({ canvasContext: ctx, viewport: vp }).promise;
        } else {
          const copy = new Uint8Array(stored.bytes.byteLength);
          copy.set(stored.bytes);
          const url = URL.createObjectURL(new Blob([copy], { type: stored.mimeType || doc.mime_type }));
          try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = () => reject(new Error('Could not decode source image.'));
              el.src = url;
            });
            const scale = Math.min(1, 900 / Math.max(1, img.width));
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          } finally {
            URL.revokeObjectURL(url);
          }
        }

        // Paint opaque redaction masks over answer/solution regions when masked === true
        if (!cancelled && masked && boxes.length > 0) {
          for (const b of boxes) {
            const pad = 4;
            const x = Math.max(0, b.x * canvas.width - pad);
            const y = Math.max(0, b.y * canvas.height - pad);
            const w = Math.min(canvas.width - x, b.w * canvas.width + pad * 2);
            const h = Math.min(canvas.height - y, b.h * canvas.height + pad * 2);
            ctx.fillStyle = '#181612';
            ctx.fillRect(x, y, w, h);
            ctx.strokeStyle = '#e4a348';
            ctx.lineWidth = 1;
            ctx.strokeRect(x, y, w, h);
          }
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      } finally {
        pdf?.destroy?.();
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      pdf?.destroy?.();
    };
  }, [adapter, activeWorkspaceId, documentId, pageNumber, masked, questionNumber]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
        <ShieldCheck size={14} style={{ color: masked ? 'var(--sx-status-success)' : 'var(--sx-text-muted)' }} />
        <Badge tone={masked ? 'success' : 'info'}>
          {masked ? `Source Page ${pageNumber} — Answer Regions Masked (${maskCount})` : `Source Page ${pageNumber} — Full Teacher View`}
        </Badge>
      </div>
      {loading && <StateLoading label="Rendering source page…" />}
      {error && <StateError title="Source Preview Notice" detail={error} />}
      <canvas
        ref={canvasRef}
        aria-label={masked ? `Masked source page ${pageNumber} with solutions hidden` : `Unmasked source page ${pageNumber}`}
        style={{
          maxWidth: '100%',
          height: 'auto',
          borderRadius: 'var(--sx-radius-sm)',
          border: '1px solid var(--sx-border-hairline)',
          display: error ? 'none' : 'block'
        }}
      />
    </div>
  );
}
