import { AlertTriangle, ShieldCheck } from 'lucide-react';

export interface AIGeneratedBadgeProps {
  /** Whether content came from an offline structured template, live AI draft, or verified source. */
  variant?: 'generated' | 'offline-guide' | 'verified';
  label?: string;
}

/**
 * Non-dismissable provenance badge (REQ-131 / SYNADEX_MASTER §18).
 * Clearly separates verified textbook/official sources from AI or template drafts.
 */
export function AIGeneratedBadge({ variant = 'generated', label }: AIGeneratedBadgeProps) {
  const isVerified = variant === 'verified';
  const defaultText =
    variant === 'verified'
      ? 'Verified Source'
      : variant === 'offline-guide'
        ? 'Offline Outline — Verify Facts'
        : 'AI Generated — Verify Facts';

  return (
    <span
      role="status"
      data-ai-badge={variant}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 9px',
        borderRadius: '999px',
        fontSize: '0.72rem',
        fontWeight: 600,
        letterSpacing: '0.01em',
        border: isVerified
          ? '1px solid color-mix(in srgb, var(--sx-status-success) 55%, transparent)'
          : '1px solid color-mix(in srgb, var(--sx-status-warning) 55%, transparent)',
        background: isVerified
          ? 'color-mix(in srgb, var(--sx-status-success) 12%, transparent)'
          : 'color-mix(in srgb, var(--sx-status-warning) 12%, transparent)',
        color: isVerified ? 'var(--sx-status-success)' : 'var(--sx-status-warning)',
        whiteSpace: 'nowrap'
      }}
    >
      {isVerified ? (
        <ShieldCheck size={12} strokeWidth={2} aria-hidden="true" />
      ) : (
        <AlertTriangle size={12} strokeWidth={2} aria-hidden="true" />
      )}
      <span>{label ?? defaultText}</span>
    </span>
  );
}
