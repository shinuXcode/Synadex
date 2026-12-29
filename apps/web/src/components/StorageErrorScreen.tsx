import { AlertTriangle, Layers, RefreshCw } from 'lucide-react';
import { Button, Card, SynadexLogo } from '@synadex/ui';

export function StorageErrorScreen({
  kind,
  message,
  onRetry
}: {
  kind: 'tab-locked' | 'recovery-error' | 'fatal-error';
  message: string;
  onRetry: () => void;
}) {
  const isTabLock = kind === 'tab-locked';
  return (
    <main
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20
      }}
    >
      <Card style={{ maxWidth: 520, width: '100%' }} padding={28}>
        <div style={{ marginBottom: 20, paddingBottom: 16, borderBottom: '1px solid var(--sx-border-hairline)' }}>
          <SynadexLogo size={32} showWordmark />
        </div>
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            color: isTabLock ? 'var(--sx-status-warning)' : 'var(--sx-status-danger)',
            marginBottom: 12
          }}
        >
          {isTabLock ? <Layers size={20} strokeWidth={1.75} /> : <AlertTriangle size={20} strokeWidth={1.75} />}
          <h1 className="sx-display" style={{ margin: 0, fontSize: '1.45rem', fontWeight: 500 }}>
            {isTabLock ? 'Active in Another Tab' : 'Safe Storage Recovery'}
          </h1>
        </div>
        <p style={{ margin: '0 0 14px', color: 'var(--sx-text-primary)', fontSize: '0.92rem', lineHeight: 1.6 }}>
          {message}
        </p>
        <p style={{ margin: '0 0 22px', color: 'var(--sx-text-secondary)', fontSize: '0.84rem', lineHeight: 1.55 }}>
          {isTabLock
            ? 'SQLite WASM (opfs-sahpool) enforces a single writer tab to prevent corruption. Close the other tab and click Retry.'
            : 'Synadex intentionally refused to create an empty fallback database so your existing data stays protected.'}
        </p>
        <Button variant="primary" onClick={onRetry}>
          <RefreshCw size={16} />
          Retry Opening Storage
        </Button>
      </Card>
    </main>
  );
}
