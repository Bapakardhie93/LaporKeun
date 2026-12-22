import type { InfrastructureReport } from '@/types/report';

export const MAX_SYNC_RETRIES = 5;

export function retryDelayMs(retryCount: number) {
  return Math.min(15 * 60 * 1000, 5_000 * 2 ** Math.max(0, retryCount - 1));
}

export function shouldAttemptSync(
  report: InfrastructureReport,
  now = Date.now(),
  force = false,
) {
  if (report.source !== 'warga' || report.sync?.status === 'synced') return false;
  if (force) return true;
  const sync = report.sync;
  if (!sync) return true;
  if (sync.status === 'failed' && sync.retryCount >= MAX_SYNC_RETRIES) return false;
  if (sync.status === 'uploading') {
    const startedAt = new Date(sync.updatedAt).getTime();
    return !Number.isFinite(startedAt) || now - startedAt > 10 * 60 * 1000;
  }
  if (sync.nextRetryAt) {
    const retryAt = new Date(sync.nextRetryAt).getTime();
    if (Number.isFinite(retryAt) && retryAt > now) return false;
  }
  return true;
}
