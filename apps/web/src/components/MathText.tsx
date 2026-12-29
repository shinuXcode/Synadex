import { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';

/**
 * Offline KaTeX math renderer. Converts inline `$...$` and display `$$...$$` safely
 * (throwOnError: false, strict: false, trust: false — zero raw HTML XSS!).
 */
export function MathText({ text, display = false }: { text: string; display?: boolean }) {
  const html = useMemo(() => {
    if (display) {
      try {
        return { isSingle: true, out: katex.renderToString(text, { displayMode: true, throwOnError: false, trust: false }) };
      } catch {
        return { isSingle: false, out: text };
      }
    }
    if (!text.includes('$')) return { isSingle: false, out: null };
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const rendered = escaped.replace(/\$\$([^$]+)\$\$/g, (_, expr: string) => {
      const unescaped = expr.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      return katex.renderToString(unescaped, { displayMode: true, throwOnError: false, trust: false });
    }).replace(/\$([^$]+)\$/g, (_, expr: string) => {
      const unescaped = expr.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
      return katex.renderToString(unescaped, { displayMode: false, throwOnError: false, trust: false });
    });
    return { isSingle: true, out: rendered };
  }, [text, display]);

  if (!html.isSingle || !html.out) return <span>{text}</span>;
  return <span dangerouslySetInnerHTML={{ __html: html.out }} />;
}
