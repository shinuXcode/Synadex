import React from 'react';

/**
 * Synadex geometric monograph mark — exact point-symmetric twin-folio "S"
 * around a central scholar-brass pivot diamond on a 32×32 grid.
 */
export function SynadexLogo({
  size = 28,
  showWordmark = false
}: {
  size?: number;
  showWordmark?: boolean;
}) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        style={{ flexShrink: 0 }}
      >
        <rect
          x="2.5"
          y="2.5"
          width="27"
          height="27"
          rx="6.5"
          fill="var(--sx-bg-elevated)"
          stroke="var(--sx-border-strong)"
          strokeWidth="1.25"
        />
        <path
          d="M21.75 9.5H12.9A3.25 3.25 0 0 0 12.9 16"
          stroke="var(--sx-text-primary)"
          strokeWidth="2.15"
          strokeLinecap="round"
        />
        <path
          d="M10.25 22.5H19.1A3.25 3.25 0 0 0 19.1 16"
          stroke="var(--sx-text-primary)"
          strokeWidth="2.15"
          strokeLinecap="round"
        />
        <path
          d="M16 13.7L18.3 16L16 18.3L13.7 16Z"
          fill="var(--sx-accent-primary)"
        />
      </svg>
      {showWordmark && (
        <span
          className="sx-display"
          style={{
            fontSize: '1.18rem',
            fontWeight: 600,
            letterSpacing: '-0.025em',
            color: 'var(--sx-text-primary)',
            lineHeight: 1
          }}
        >
          Synadex
        </span>
      )}
    </span>
  );
}

/** Symmetric 36×36 hairline emblem used next to active page headings across all routes. */
export function PageIconFrame({
  children,
  active = true
}: {
  children: React.ReactNode;
  active?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className="sx-page-icon-frame"
      data-active={String(active)}
    >
      {children}
    </span>
  );
}
