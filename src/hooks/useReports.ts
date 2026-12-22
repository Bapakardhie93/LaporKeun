import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { MOCK_REPORTS } from '@/data/mock-reports';
import { createReportRepository } from '@/stores/reportRepository';
import { persistPhoto, removePhoto } from '@/services/reportPhotos';
import { syncPendingReports } from '@/services/reportSync';
import { fetchRemoteStatuses } from '@/services/staffReports';
import { subscribeToUserReportChanges } from '@/services/reportRealtime';
import { useAuth } from '@/hooks/useAuth';

const repository = createReportRepository(AsyncStorage, {
  persist: persistPhoto,
  remove: removePhoto,
});
const serverSnapshot = repository.getSnapshot();
let syncInFlight: Promise<void> | null = null;

export function useReports() {
  const { session } = useAuth();
  const network = Network.useNetworkState();
  const online =
    network.isConnected === true && network.isInternetReachable !== false;
  const state = useSyncExternalStore(
    repository.subscribe,
    repository.getSnapshot,
    () => serverSnapshot,
  );
  useEffect(() => {
    void repository.load();
  }, []);
  const pendingFingerprint = useMemo(
    () =>
      state.reports
        .filter((report) => report.source === 'warga' && report.sync?.status !== 'synced')
        .map((report) => `${report.id}:${report.sync?.updatedAt ?? 'pending'}`)
        .join('|'),
    [state.reports],
  );
  const reportIdsFingerprint = useMemo(
    () => state.reports.map((report) => report.id).sort().join('|'),
    [state.reports],
  );
  const reportIds = useMemo(
    () => (reportIdsFingerprint ? reportIdsFingerprint.split('|') : []),
    [reportIdsFingerprint],
  );
  const syncNow = useCallback(async (force = false) => {
    if (!session || !online || !state.hydrated || !pendingFingerprint) return;
    if (syncInFlight) return syncInFlight;
    syncInFlight = syncPendingReports(state.reports, repository, { force })
      .then(() => undefined)
      .finally(() => {
        syncInFlight = null;
      });
    return syncInFlight;
  }, [online, pendingFingerprint, session, state.hydrated, state.reports]);
  useEffect(() => {
    void syncNow();
  }, [syncNow]);
  useEffect(() => {
    if (!session || !online || !state.hydrated || !reportIdsFingerprint) return;
    let active = true;
    void fetchRemoteStatuses(reportIds)
      .then((updates) => {
        if (active && updates.length)
          void repository.applyRemoteStatuses(updates).catch(() => undefined);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [online, reportIds, reportIdsFingerprint, session, state.hydrated]);
  useEffect(() => {
    if (!session || !online || !state.hydrated) return;
    try {
      return subscribeToUserReportChanges(session.user.id, (change) => {
        void repository.applyRemoteStatuses([change]).catch(() => undefined);
      });
    } catch {
      return undefined;
    }
  }, [online, session, state.hydrated]);
  const allReports = useMemo(
    () => [...state.reports, ...MOCK_REPORTS],
    [state.reports],
  );
  return {
    ...state,
    localReports: state.reports,
    reports: allReports,
    saveReport: repository.saveReport,
    saveDraft: repository.saveDraft,
    removeReport: repository.removeReport,
    discardDraft: repository.discardDraft,
    retry: repository.load,
    syncNow,
    online,
  };
}
