import type {
  InfrastructureReport,
  ReportDraft,
  ReportStatus,
  ReportSync,
} from '../types/report';
import { createPendingSync, isDraft, isReport } from '../utils/reports';

export const STORAGE_KEY = '@laporkeun/reports/v2';
export const LEGACY_KEY = '@laporkeun/reports/v1';
type Data = { reports: InfrastructureReport[]; draft: ReportDraft | null };
type Snapshot = Data & { hydrated: boolean; error: string | null };
type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<unknown>;
};
type Photos = {
  persist: (uri: string) => Promise<string>;
  remove: (uri: string) => Promise<void>;
};

function parse(value: string | null, legacy = false): Data {
  if (value === null) return { reports: [], draft: null };
  const parsed: unknown = JSON.parse(value);
  const data = legacy ? { reports: parsed, draft: null } : parsed;
  if (
    !data ||
    typeof data !== 'object' ||
    !('reports' in data) ||
    !Array.isArray(data.reports) ||
    !data.reports.every(isReport) ||
    !('draft' in data) ||
    (data.draft !== null && !isDraft(data.draft)) ||
    new Set(data.reports.map((r: InfrastructureReport) => r.id)).size !==
      data.reports.length
  ) {
    throw new Error(
      'Data tersimpan tidak dapat dibaca. Data asli tetap dipertahankan.',
    );
  }
  return data as Data;
}
function photoUris(data: Data) {
  return new Set(
    [...data.reports.map((r) => r.photoUri), data.draft?.photoUri].filter(
      (uri): uri is string => !!uri,
    ),
  );
}

// Serialize writes across screens; publish only after durable storage succeeds.
export function createReportRepository(storage: Storage, photos: Photos) {
  let snapshot: Snapshot = {
    reports: [],
    draft: null,
    hydrated: false,
    error: null,
  };
  const listeners = new Set<() => void>();
  let loading: Promise<void> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const publish = (next: Snapshot) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };
  const load = (): Promise<void> => {
    if (snapshot.hydrated) return Promise.resolve();
    if (loading) return loading;
    loading = (async () => {
      try {
        const current = await storage.getItem(STORAGE_KEY);
        const data =
          current === null
            ? parse(await storage.getItem(LEGACY_KEY), true)
            : parse(current);
        publish({ ...data, hydrated: true, error: null });
      } catch (error) {
        publish({
          ...snapshot,
          error:
            error instanceof SyntaxError
              ? 'Data tersimpan rusak. Data asli tetap dipertahankan.'
              : error instanceof Error
                ? error.message
                : 'Penyimpanan tidak dapat dibaca.',
        });
      } finally {
        loading = null;
      }
    })();
    return loading;
  };
  const mutate = (operation: (data: Data) => Data, photo?: string) => {
    const task = queue.then(async () => {
      await load();
      if (!snapshot.hydrated)
        throw new Error('Penyimpanan belum siap. Coba muat ulang laporan.');
      const before = snapshot;
      let ownedPhoto: string | undefined;
      try {
        const persistedPhoto = photo ? await photos.persist(photo) : undefined;
        if (persistedPhoto && persistedPhoto !== photo)
          ownedPhoto = persistedPhoto;
        let next = operation(before);
        if (photo && persistedPhoto) {
          next = {
            reports: next.reports.map((r) =>
              r.photoUri === photo ? { ...r, photoUri: persistedPhoto } : r,
            ),
            draft:
              next.draft?.photoUri === photo
                ? { ...next.draft, photoUri: persistedPhoto }
                : next.draft,
          };
        }
        await storage.setItem(STORAGE_KEY, JSON.stringify(next));
        publish({ ...next, hydrated: true, error: null });
        const retained = photoUris(next);
        await Promise.all(
          [...photoUris(before)]
            .filter((uri) => !retained.has(uri))
            .map((uri) => photos.remove(uri).catch(() => {})),
        );
      } catch (error) {
        if (ownedPhoto) await photos.remove(ownedPhoto).catch(() => {});
        throw new Error(
          error instanceof Error
            ? `Belum tersimpan. ${error.message}`
            : 'Belum tersimpan. Periksa ruang penyimpanan dan coba lagi.',
        );
      }
    });
    queue = task.catch(() => {});
    return task;
  };
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    load,
    saveReport: (
      report: InfrastructureReport,
      consumeDraft = false,
      editing = false,
    ) => {
      if (!isReport(report))
        return Promise.reject(
          new Error('Lengkapi judul, deskripsi, dan koordinat yang valid.'),
        );
      return mutate((data) => {
        if (editing && !data.reports.some((r) => r.id === report.id))
          throw new Error('Laporan sudah dihapus.');
        const previous = data.reports.find((r) => r.id === report.id);
        const nextReport: InfrastructureReport = {
          ...report,
          sync:
            report.source === 'warga'
              ? createPendingSync(report.id, previous?.sync ?? report.sync)
              : undefined,
        };
        return {
          reports: [
            nextReport,
            ...data.reports.filter((r) => r.id !== report.id),
          ],
          draft: consumeDraft ? null : data.draft,
        };
      }, report.photoUri);
    },
    saveDraft: (draft: ReportDraft) => {
      if (!isDraft(draft))
        return Promise.reject(
          new Error('Draft tidak valid. Periksa isian Anda.'),
        );
      return mutate((data) => ({ ...data, draft }), draft.photoUri);
    },
    removeReport: (id: string) =>
      mutate((data) => ({
        ...data,
        reports: data.reports.filter((r) => r.id !== id),
      })),
    discardDraft: () => mutate((data) => ({ ...data, draft: null })),
    applyRemoteStatuses: (
      updates: { id: string; status: ReportStatus }[],
    ) =>
      mutate((data) => {
        const statuses = new Map(updates.map((update) => [update.id, update.status]));
        return {
          ...data,
          reports: data.reports.map((item) => {
            const status = statuses.get(item.id);
            return status ? { ...item, status } : item;
          }),
        };
      }),
    updateSync: (id: string, patch: Partial<ReportSync>) =>
      mutate((data) => {
        const report = data.reports.find((item) => item.id === id);
        if (!report) throw new Error('Laporan tidak ditemukan.');
        const current = report.sync ?? createPendingSync(id);
        return {
          ...data,
          reports: data.reports.map((item) =>
            item.id === id
              ? {
                  ...item,
                  sync: {
                    ...current,
                    ...patch,
                    updatedAt: new Date().toISOString(),
                  },
                }
              : item,
          ),
        };
      }),
    completeSync: (
      id: string,
      result: Pick<ReportSync, 'serverId'> &
        Partial<Pick<ReportSync, 'remotePhotoPath'>>,
    ) =>
      mutate((data) => {
        const report = data.reports.find((item) => item.id === id);
        if (!report) throw new Error('Laporan tidak ditemukan.');
        const current = report.sync ?? createPendingSync(id);
        return {
          ...data,
          reports: data.reports.map((item) =>
            item.id === id
              ? {
                  ...item,
                  sync: {
                    ...current,
                    ...result,
                    status: 'synced' as const,
                    lastError: undefined,
                    updatedAt: new Date().toISOString(),
                  },
                }
              : item,
          ),
        };
      }),
  };
}
