import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  style,
  children,
  ...rest
}: ButtonProps) {
  const classes = [
    'sx-btn',
    size === 'sm' ? 'sx-btn-sm' : '',
    `sx-btn-${variant}`,
    className
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <button type={rest.type ?? 'button'} className={classes} style={style} {...rest}>
      {children}
    </button>
  );
}

export function Card({
  children,
  className = '',
  style,
  padding = 20
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  padding?: number;
}) {
  return (
    <div className={`sx-card ${className}`} style={{ padding, ...style }}>
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral'
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';
}) {
  const toneClass = tone === 'neutral' ? '' : `sx-badge-${tone}`;
  return <span className={`sx-badge ${toneClass}`}>{children}</span>;
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
  id
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className="sx-switch"
      onClick={() => onChange(!checked)}
    >
      <motion.span
        className="sx-switch-thumb"
        animate={{ x: checked ? 18 : 0 }}
        transition={{ type: 'spring', stiffness: 520, damping: 32 }}
      />
    </button>
  );
}

export function Input({
  className = '',
  style,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`sx-input ${className}`} style={style} {...rest} />;
}

export function Select({
  className = '',
  style,
  children,
  ...rest
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`sx-select ${className}`} style={style} {...rest}>
      {children}
    </select>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="sx-kbd">{children}</kbd>;
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div
        style={{
          height: 5,
          borderRadius: 'var(--sx-radius-full)',
          background: 'var(--sx-bg-hover)',
          overflow: 'hidden'
        }}
      >
        <motion.div
          style={{
            height: '100%',
            width: '100%',
            transformOrigin: '0% 50%',
            background: 'var(--sx-accent-primary)'
          }}
          initial={false}
          animate={{ scaleX: clamped / 100 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
    </div>
  );
}

export function Dialog({
  open,
  title,
  onClose,
  children,
  maxWidth = 560
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: number;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    const active = document.activeElement;
    if (!panelRef.current?.contains(active)) {
      panelRef.current?.focus();
    }
    return () => {
      window.removeEventListener('keydown', onKey);
      previousFocusRef.current?.focus?.();
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sx-dialog-backdrop"
          className="sx-dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
        >
          <motion.div
            key="sx-dialog-panel"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className="sx-dialog-panel"
            style={{ maxWidth }}
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.985 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                paddingBottom: 14,
                marginBottom: 16,
                borderBottom: '1px solid var(--sx-border-hairline)'
              }}
            >
              <h2 className="sx-display" style={{ margin: 0, fontSize: '1.35rem', fontWeight: 500 }}>
                {title}
              </h2>
              <Button variant="ghost" size="sm" aria-label="Close dialog" onClick={onClose}>
                <X size={17} />
              </Button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
