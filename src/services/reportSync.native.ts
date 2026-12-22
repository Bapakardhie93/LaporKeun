import { File } from 'expo-file-system';
import type { InfrastructureReport, ReportSync } from '@/types/report';
import { hasSupabaseConfig, supabase } from '@/services/supabase';
import {
  retryDelayMs,
  shouldAttemptSync,
} from '@/services/syncRetry';

const REPORTS_BUCKET = 'report-photos';

export type SyncRepository = {
  updateSync: (id: string, patch: Partial<ReportSync>) => Promise<void>;
  completeSync: (
    id: string,
    result: Pick<ReportSync, 'serverId'> &
      Partial<Pick<ReportSync, 'remotePhotoPath'>>,
  ) => Promise<void>;
};

export function isSyncableReport(report: InfrastructureReport): boolean {
  return (
    report.source === 'warga' && report.sync?.status !== 'synced'
  );
}

function messageFor(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return 'Sinkronisasi gagal. Coba lagi saat koneksi tersedia.';
}

function extensionFor(uri: string): string {
  const match = /\.(jpe?g|png|webp|heic|avif)(?:$|\?)/i.exec(uri);
  if (match) return match[1].toLowerCase().replace('jpeg', 'jpg');
  const mime = /^data:(image\/[^;]+);/i.exec(uri)?.[1];
  return mime?.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
}

function contentTypeFor(extension: string): string {
  return extension === 'jpg' ? 'image/jpeg' : `image/${extension}`;
}

async function readPhoto(uri: string): Promise<Uint8Array | Blob> {
  const file = new File(uri);
  if (!file.exists) throw new Error('Foto laporan tidak ditemukan di perangkat.');
  if (file.size > 5 * 1024 * 1024)
    throw new Error('Ukuran foto maksimal 5 MB.');
  return file.bytes();
}

async function uploadReport(report: InfrastructureReport) {
  if (!hasSupabaseConfig)
    throw new Error('Konfigurasi server belum tersedia.');
  const { data: sessionData, error: sessionError } =
    await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user.id;
  if (!userId) throw new Error('Sesi pengguna belum tersedia.');

  let remotePhotoPath = report.sync?.remotePhotoPath;
  if (report.photoUri) {
    const extension = extensionFor(report.photoUri);
    remotePhotoPath = `${userId}/${report.id}.${extension}`;
    const body = await readPhoto(report.photoUri);
    const { error } = await supabase.storage
      .from(REPORTS_BUCKET)
      .upload(remotePhotoPath, body, {
        contentType: contentTypeFor(extension),
        upsert: true,
      });
    if (error) throw error;
  }

  const row = {
    client_id: report.sync?.idempotencyKey ?? report.id,
    user_id: userId,
    title: report.title,
    category: report.category,
    description: report.description,
    latitude: report.coordinate.latitude,
    longitude: report.coordinate.longitude,
    hazard: report.hazard,
    status: report.status,
    reported_at: report.reportedAt,
    photo_path: remotePhotoPath ?? null,
  };
  const { data, error } = await supabase
    .from('reports')
    .upsert(row, { onConflict: 'client_id' })
    .select('id')
    .maybeSingle();
  if (error) throw error;
  return {
    serverId: typeof data?.id === 'string' ? data.id : row.client_id,
    remotePhotoPath,
  };
}

export async function syncPendingReports(
  reports: InfrastructureReport[],
  repository: SyncRepository,
  options: { force?: boolean } = {},
): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  let failed = 0;
  for (const report of reports) {
    if (!shouldAttemptSync(report, Date.now(), options.force)) continue;
    const retryCount = (report.sync?.retryCount ?? 0) + 1;
    await repository.updateSync(report.id, {
      status: 'uploading',
      retryCount,
      lastError: undefined,
        nextRetryAt: undefined,
    });
    try {
      const result = await uploadReport(report);
      await repository.completeSync(report.id, result);
      synced += 1;
    } catch (error) {
      failed += 1;
      await repository.updateSync(report.id, {
        status: 'failed',
        lastError: messageFor(error),
        nextRetryAt: new Date(Date.now() + retryDelayMs(retryCount)).toISOString(),
      });
    }
  }
  return { synced, failed };
}
