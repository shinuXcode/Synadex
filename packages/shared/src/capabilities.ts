import type { DeviceCapabilities, GraphicsTier } from './types';

function probeWebGl(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function detectGraphicsTier(opts: {
  hasWebGl: boolean;
  prefersReducedMotion: boolean;
  deviceMemoryGb: number | null;
  hardwareConcurrency: number;
}): GraphicsTier {
  if (opts.prefersReducedMotion || !opts.hasWebGl) return 0;
  if (opts.deviceMemoryGb !== null && opts.deviceMemoryGb <= 2) return 0;
  if (opts.hardwareConcurrency <= 2) return 0;
  if (opts.deviceMemoryGb !== null && opts.deviceMemoryGb >= 6 && opts.hardwareConcurrency >= 4) {
    return 2;
  }
  return 1;
}

export function detectDeviceCapabilities(): DeviceCapabilities {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  const prefersReducedMotion =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  const hardwareConcurrency = nav?.hardwareConcurrency ?? 2;
  const deviceMemoryRaw = nav && 'deviceMemory' in nav ? (nav as { deviceMemory?: number }).deviceMemory : undefined;
  const deviceMemoryGb = typeof deviceMemoryRaw === 'number' ? deviceMemoryRaw : null;
  const hasWebGl = probeWebGl();
  const supportsOpfs =
    typeof nav?.storage?.getDirectory === 'function' && typeof WebAssembly !== 'undefined';
  const supportsWebLocks = typeof nav?.locks?.request === 'function';
  const supportsWebCrypto = typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined';
  const supportsPersistentStorage = typeof nav?.storage?.persist === 'function';
  const isOnline = nav?.onLine ?? true;

  return {
    graphicsTier: detectGraphicsTier({
      hasWebGl,
      prefersReducedMotion,
      deviceMemoryGb,
      hardwareConcurrency
    }),
    prefersReducedMotion,
    supportsOpfs,
    supportsWebLocks,
    supportsWebCrypto,
    supportsPersistentStorage,
    isOnline,
    hardwareConcurrency,
    deviceMemoryGb,
    hasWebGl
  };
}
