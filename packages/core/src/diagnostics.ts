import type { DeviceCapabilities, StorageEngineId } from '@synadex/shared';
import type { StorageEstimate } from '@synadex/database';
import { APP_VERSION } from '@synadex/sync';

export interface SanitizedDiagnostics {
  app: 'Synadex';
  version: string;
  generatedAt: string;
  note: 'Contains zero personal study records, credentials, or tokens.';
  storage: {
    activeEngine: StorageEngineId;
    persisted: boolean | null;
    usageBytes: number | null;
    quotaBytes: number | null;
    counts: StorageEstimate['recordCounts'];
  };
  capabilities: DeviceCapabilities;
  enabledModuleCount: number;
  totalModuleCount: number;
}

export function buildSanitizedDiagnostics(input: {
  estimate: StorageEstimate;
  capabilities: DeviceCapabilities;
  enabledModuleCount: number;
  totalModuleCount: number;
}): SanitizedDiagnostics {
  return {
    app: 'Synadex',
    version: APP_VERSION,
    generatedAt: new Date().toISOString(),
    note: 'Contains zero personal study records, credentials, or tokens.',
    storage: {
      activeEngine: input.estimate.engine,
      persisted: input.estimate.persisted,
      usageBytes: input.estimate.usageBytes,
      quotaBytes: input.estimate.quotaBytes,
      counts: input.estimate.recordCounts
    },
    capabilities: input.capabilities,
    enabledModuleCount: input.enabledModuleCount,
    totalModuleCount: input.totalModuleCount
  };
}
