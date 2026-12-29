import React from 'react';
import { AlertTriangle, CheckCircle2, Inbox, Loader2, WifiOff } from 'lucide-react';
import { Button, Card } from './Primitives';

export function StateLoading({ label = 'Loading…' }: { label?: string }) {
  return (
    <Card padding={18}>
      <div role="status" aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--sx-text-secondary)', fontSize: '0.875rem' }}>
          <Loader2 size={17} strokeWidth={1.75} className="sx-spin" />
          <span>{label}</span>
        </div>
        <div className="sx-skeleton" style={{ height: 14, width: '62%' }} aria-hidden="true" />
        <div className="sx-skeleton" style={{ height: 12, width: '88%' }} aria-hidden="true" />
      </div>
    </Card>
  );
}

/**
 * Press-and-hold destructive action button (ig.odt: Hold to confirm).
 * Prevents accidental wipes while remaining keyboard-accessible via Space/Enter hold.
 */
export function HoldToConfirmButton({
  label,
  holdMs = 1100,
  onConfirm,
  disabled
}: {
  label: string;
  holdMs?: number;
  onConfirm: () => void | Promise<void>;
  disabled?: boolean;
}) {
  const [progress, setProgress] = React.useState(0);
  const rafRef = React.useRef<number | null>(null);
  const startRef = React.useRef<number | null>(null);
  const firedRef = React.useRef(false);

  const stop = React.useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    startRef.current = null;
    setProgress(0);
  }, []);

  const tick = React.useCallback(() => {
    if (startRef.current === null) return;
    const pct = Math.min(1, (performance.now() - startRef.current) / holdMs);
    setProgress(pct);
    if (pct >= 1) {
      if (!firedRef.current) {
        firedRef.current = true;
        stop();
        void onConfirm();
      }
      return;
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [holdMs, onConfirm, stop]);

  const start = React.useCallback(() => {
    if (disabled) return;
    firedRef.current = false;
    startRef.current = performance.now();
    rafRef.current = requestAnimationFrame(tick);
  }, [disabled, tick]);

  React.useEffect(() => stop, [stop]);

  return (
    <Button
      variant="danger"
      disabled={disabled}
      className="sx-hold-btn"
      aria-label={`${label} (hold for ${Math.round(holdMs / 100) / 10} seconds)`}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && startRef.current === null) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop();
      }}
    >
      <span className="sx-hold-fill" style={{ transform: `scaleX(${progress})` }} aria-hidden="true" />
      <span style={{ position: 'relative', zIndex: 1 }}>
        {progress > 0 ? `Hold… ${Math.round(progress * 100)}%` : label}
      </span>
    </Button>
  );
}

export function StateEmpty({
  title,
  description,
  actionLabel,
  onAction
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <Card style={{ textAlign: 'center', padding: '36px 24px', borderStyle: 'dashed', borderColor: 'var(--sx-border-subtle)' }}>
      <div
        style={{
          display: 'inline-flex',
          padding: 12,
          borderRadius: 'var(--sx-radius-md)',
          border: '1px solid var(--sx-border-hairline)',
          background: 'var(--sx-bg-canvas)',
          color: 'var(--sx-text-secondary)',
          marginBottom: 14
        }}
      >
        <Inbox size={20} strokeWidth={1.6} />
      </div>
      <h3 className="sx-display" style={{ margin: '0 0 6px', fontSize: '1.2rem', fontWeight: 500 }}>{title}</h3>
      <p style={{ margin: '0 auto 18px', maxWidth: '46ch', color: 'var(--sx-text-secondary)', fontSize: '0.875rem' }}>
        {description}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </Card>
  );
}

export function StateError({
  title = 'Something went wrong',
  detail,
  onRetry
}: {
  title?: string;
  detail?: string;
  onRetry?: () => void;
}) {
  return (
    <Card style={{ borderColor: 'color-mix(in srgb, var(--sx-status-danger) 55%, transparent)' }} padding={16}>
      <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--sx-status-danger)', fontWeight: 600, fontSize: '0.9rem' }}>
          <AlertTriangle size={17} strokeWidth={1.75} />
          <span>{title}</span>
        </div>
        {detail && <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--sx-text-secondary)' }}>{detail}</p>}
        {onRetry && (
          <div>
            <Button size="sm" onClick={onRetry}>Try again</Button>
          </div>
        )}
      </div>
    </Card>
  );
}

export function StateOffline({ label }: { label: string }) {
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '7px 20px',
        borderBottom: '1px solid color-mix(in srgb, var(--sx-status-info) 40%, transparent)',
        background: 'color-mix(in srgb, var(--sx-status-info) 8%, var(--sx-bg-canvas))',
        color: 'var(--sx-status-info)',
        fontSize: '0.8125rem',
        fontWeight: 500
      }}
    >
      <WifiOff size={14} strokeWidth={1.75} />
      <span>{label}</span>
    </div>
  );
}

export function StateSuccess({ message, onDismiss }: { message: string; onDismiss?: () => void }) {
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        padding: '10px 14px',
        borderRadius: 'var(--sx-radius-md)',
        border: '1px solid color-mix(in srgb, var(--sx-status-success) 40%, transparent)',
        background: 'color-mix(in srgb, var(--sx-status-success) 8%, var(--sx-bg-surface))',
        color: 'var(--sx-status-success)',
        fontSize: '0.875rem'
      }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        <CheckCircle2 size={16} strokeWidth={1.75} />
        {message}
      </span>
      {onDismiss && (
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          OK
        </Button>
      )}
    </div>
  );
}
