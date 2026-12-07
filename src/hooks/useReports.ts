import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { MOCK_REPORTS } from '@/data/mock-reports';
import { createReportRepository } from '@/stores/reportRepository';
import { persistPhoto, removePhoto } from '@/services/reportPhotos';

const repository = createReportRepository(AsyncStorage, {
  persist: persistPhoto,
  remove: removePhoto,
});
const serverSnapshot = repository.getSnapshot();
export function useReports() {
  const state = useSyncExternalStore(
    repository.subscribe,
    repository.getSnapshot,
    () => serverSnapshot,
  );
  useEffect(() => {
    void repository.load();
  }, []);
  return {
    ...state,
    localReports: state.reports,
    reports: [...state.reports, ...MOCK_REPORTS],
    saveReport: repository.saveReport,
    saveDraft: repository.saveDraft,
    removeReport: repository.removeReport,
    discardDraft: repository.discardDraft,
    retry: repository.load,
  };
}
