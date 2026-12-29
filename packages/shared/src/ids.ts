export function nowMs(): number {
  return Date.now();
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    const ts = Date.now().toString(16).padStart(12, '0');
    const rand = crypto.randomUUID().replace(/-/g, '').slice(12);
    return `${ts.slice(0, 8)}-${ts.slice(8, 12)}-7${rand.slice(1, 4)}-${((parseInt(rand.slice(4, 5), 16) & 0x3) | 0x8).toString(16)}${rand.slice(5, 8)}-${rand.slice(8, 20)}`;
  }
  const ts = Date.now().toString(16).padStart(12, '0');
  const r = () => Math.floor(Math.random() * 16).toString(16);
  const rand = Array.from({ length: 20 }, r).join('');
  return `${ts.slice(0, 8)}-${ts.slice(8, 12)}-7${rand.slice(0, 3)}-8${rand.slice(3, 6)}-${rand.slice(6, 18)}`;
}

export function createDeviceFingerprint(): string {
  return `dev-${generateId().slice(0, 8)}`;
}
