import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';

function isMotionDisabled(): boolean {
  if (typeof document === 'undefined') return true;
  const root = document.documentElement;
  if (root.getAttribute('data-reduced-motion') === 'true') return true;
  if (root.getAttribute('data-low-resource') === 'true') return true;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return true;
  }
  return false;
}

/**
 * React Bits–style SpotlightCard: subtle cursor-tracking radial hairline light.
 * Disables pointer work automatically under reduced-motion / low-resource mode.
 */
export function SpotlightCard({
  children,
  className = '',
  style,
  padding = 16
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  padding?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || isMotionDisabled() || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    ref.current.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  };

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      className={`sx-card sx-spotlight ${className}`}
      style={{ padding, ...style }}
    >
      {children}
    </div>
  );
}

/**
 * Hairline-inspired pointer-reactive isometric SVG study index figure.
 * Layered orthographic sheets + axis ticks + brass focal node — 100% vector, zero WebGL.
 */
export function HairlineFigure({ label = 'Interactive study index diagram' }: { label?: string }) {
  const prefersReduced = useReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const shiftX = useSpring(rawX, { stiffness: 180, damping: 24, mass: 0.6 });
  const shiftY = useSpring(rawY, { stiffness: 180, damping: 24, mass: 0.6 });
  const [engaged, setEngaged] = useState(false);

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || isMotionDisabled() || e.pointerType !== 'mouse' || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawX.set(nx * 14);
    rawY.set(ny * 10);
    setEngaged(true);
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
    setEngaged(false);
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      aria-label={label}
      role="img"
      style={{ width: '100%', maxWidth: 320, aspectRatio: '4 / 3', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}
    >
      <svg
        viewBox="0 0 320 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ width: '100%', height: '100%', overflow: 'visible' }}
      >
        {/* Isometric reference crosshair */}
        <line x1="24" y1="168" x2="296" y2="168" stroke="var(--sx-border-hairline)" strokeWidth="1" strokeDasharray="3 4" />
        <line x1="160" y1="18" x2="160" y2="206" stroke="var(--sx-border-hairline)" strokeWidth="1" strokeDasharray="3 4" />

        {/* Corner registration ticks */}
        <path d="M18 30V18H30M302 30V18H290M18 190V202H30M302 190V202H290" stroke="var(--sx-border-strong)" strokeWidth="1" />

        {/* Bottom isometric layer: Local Storage Foundation */}
        <g>
          <polygon
            points="160,126 248,158 160,190 72,158"
            fill="var(--sx-bg-canvas)"
            stroke="var(--sx-border-strong)"
            strokeWidth="1.1"
          />
          <line x1="116" y1="142" x2="204" y2="174" stroke="var(--sx-border-hairline)" strokeWidth="1" />
          <line x1="116" y1="174" x2="204" y2="142" stroke="var(--sx-border-hairline)" strokeWidth="1" />
        </g>

        {/* Middle isometric layer: Module & Schema Plane */}
        <motion.g
          style={{
            x: engaged ? shiftX : 0,
            y: engaged ? shiftY : 0
          }}
        >
          <polygon
            points="160,86 248,118 160,150 72,118"
            fill="var(--sx-bg-surface)"
            stroke="var(--sx-text-secondary)"
            strokeWidth="1.1"
          />
          {/* Ruled index lines */}
          <line x1="108" y1="110" x2="164" y2="131" stroke="var(--sx-border-subtle)" strokeWidth="1" />
          <line x1="126" y1="103" x2="182" y2="124" stroke="var(--sx-border-subtle)" strokeWidth="1" />
          <line x1="144" y1="96" x2="200" y2="117" stroke="var(--sx-border-subtle)" strokeWidth="1" />
          <circle cx="160" cy="118" r="2.2" fill="var(--sx-accent-secondary)" />
        </motion.g>

        {/* Top isometric layer: Active Study Sheet + Brass Node */}
        <motion.g
          style={{
            x: engaged ? shiftX : 0,
            y: engaged ? shiftY : 0
          }}
          initial={prefersReduced ? false : { y: -4 }}
          animate={prefersReduced ? { y: 0 } : { y: [0, -4, 0] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Vertical connector hairlines */}
          <line x1="160" y1="110" x2="160" y2="126" stroke="var(--sx-border-subtle)" strokeWidth="1" strokeDasharray="2 2" />
          <polygon
            points="160,46 248,78 160,110 72,78"
            fill="var(--sx-bg-elevated)"
            stroke="var(--sx-text-primary)"
            strokeWidth="1.2"
          />
          {/* Brass index block */}
          <polygon
            points="160,62 184,71 160,80 136,71"
            fill="var(--sx-accent-primary)"
            fillOpacity="0.22"
            stroke="var(--sx-accent-primary)"
            strokeWidth="1.25"
          />
          <circle cx="160" cy="71" r="3" fill="var(--sx-accent-primary)" />
          {/* Micro dimension line */}
          <line x1="256" y1="78" x2="270" y2="78" stroke="var(--sx-border-strong)" strokeWidth="1" />
          <text
            x="274"
            y="81"
            fill="var(--sx-text-muted)"
            fontSize="8.5"
            fontFamily="var(--sx-font-mono)"
          >
            L3
          </text>
          <line x1="256" y1="118" x2="270" y2="118" stroke="var(--sx-border-subtle)" strokeWidth="1" />
          <text
            x="274"
            y="121"
            fill="var(--sx-text-muted)"
            fontSize="8.5"
            fontFamily="var(--sx-font-mono)"
          >
            L2
          </text>
          <line x1="256" y1="158" x2="270" y2="158" stroke="var(--sx-border-subtle)" strokeWidth="1" />
          <text
            x="274"
            y="161"
            fill="var(--sx-text-muted)"
            fontSize="8.5"
            fontFamily="var(--sx-font-mono)"
          >
            L1
          </text>
        </motion.g>

        {/* Bottom-left architectural caption */}
        <text
          x="22"
          y="200"
          fill="var(--sx-text-muted)"
          fontSize="8"
          fontFamily="var(--sx-font-mono)"
          letterSpacing="0.8"
        >
          LOCAL · OFFLINE · INDEXED
        </text>
      </svg>
    </div>
  );
}

/**
 * 21st.dev / Motion shared-element underline/pill tabs (`layoutId`).
 */
export function AnimatedTabs<T extends string>({
  items,
  active,
  onChange,
  layoutGroup,
  ariaLabel
}: {
  items: Array<{ id: T; label: string; count?: number }>;
  active: T;
  onChange: (id: T) => void;
  layoutGroup: string;
  ariaLabel: string;
}) {
  return (
    <div className="sx-tabs" role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const selected = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={selected}
            className="sx-tab"
            onClick={() => onChange(item.id)}
          >
            {selected && (
              <motion.span
                layoutId={`sx-tab-pill-${layoutGroup}`}
                className="sx-tab-indicator"
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
              />
            )}
            <span className="sx-tab-label">
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span className="sx-tabular sx-mono" style={{ fontSize: '0.6875rem', color: selected ? 'var(--sx-text-secondary)' : 'var(--sx-text-muted)' }}>
                  {item.count}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * GSAP-powered tabular-nums counter (zero layout shift, instant under reduced motion).
 */
export function CountUpMetric({ value, suffix = '' }: { value: number; suffix?: string }) {
  const numRef = useRef<HTMLSpanElement>(null);
  const prevRef = useRef(0);

  useEffect(() => {
    const el = numRef.current;
    if (!el) return;
    if (isMotionDisabled()) {
      el.textContent = `${value}${suffix}`;
      prevRef.current = value;
      return;
    }
    let cancelled = false;
    let revert: (() => void) | undefined;
    const obj = { n: prevRef.current };
    void import('gsap').then(({ gsap }) => {
      if (cancelled || !numRef.current) return;
      const ctx = gsap.context(() => {
        gsap.to(obj, {
          n: value,
          duration: 0.55,
          ease: 'power2.out',
          onUpdate: () => {
            if (numRef.current) {
              numRef.current.textContent = `${Math.round(obj.n)}${suffix}`;
            }
          }
        });
      }, el);
      revert = () => ctx.revert();
    });
    prevRef.current = value;
    return () => {
      cancelled = true;
      revert?.();
    };
  }, [value, suffix]);

  return (
    <span ref={numRef} className="sx-tabular">
      {value}
      {suffix}
    </span>
  );
}

/**
 * Restrained editorial reveal wrapper (motion.div).
 */
export function RevealBlock({
  children,
  delay = 0,
  className,
  style
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      initial={prefersReduced ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: prefersReduced ? 0 : 0.34, delay: prefersReduced ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
