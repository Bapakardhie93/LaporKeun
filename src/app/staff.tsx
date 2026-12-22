import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBottomNav } from '@/components/AppBottomNav';
import { ReportDetailCard } from '@/components/ReportDetailCard';
import { Chip, EmptyState, Notice, ScreenSkeleton, SearchField } from '@/components/Ui';
import { colors, ui } from '@/constants/theme';
import { useStaffRole } from '@/hooks/useStaffRole';
import {
  fetchStaffReports,
  fetchReportStatusHistories,
  updateStaffReportStatus,
} from '@/services/staffReports';
import { subscribeToAllReportChanges } from '@/services/reportRealtime';
import { matchesSearch, REPORT_STATUSES } from '@/utils/reports';
import type {
  InfrastructureReport,
  ReportStatus,
  ReportStatusEvent,
} from '@/types/report';

export default function StaffDashboardScreen() {
  const { staff, loading: roleLoading } = useStaffRole();
  const [reports, setReports] = useState<InfrastructureReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [updating, setUpdating] = useState<string | null>(null);
  const [history, setHistory] = useState<Map<string, ReportStatusEvent[]>>(
    () => new Map(),
  );

  const loadReports = useCallback(async (refresh = false) => {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const nextReports = await fetchStaffReports();
      setReports(nextReports);
      setHistory(
        await fetchReportStatusHistories(nextReports.map((report) => report.id)),
      );
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Laporan petugas belum dapat dimuat.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!roleLoading && !staff) router.replace('/');
  }, [roleLoading, staff]);

  useEffect(() => {
    if (!staff) return;
    const timer = setTimeout(() => void loadReports(), 0);
    let unsubscribe = () => {};
    try {
      unsubscribe = subscribeToAllReportChanges(() => void loadReports(true));
    } catch {}
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [loadReports, staff]);

  const visible = useMemo(
    () =>
      reports.filter(
        (report) =>
          matchesSearch(report, query) &&
          (statusFilter === 'Semua' || report.status === statusFilter),
      ),
    [query, reports, statusFilter],
  );

  const changeStatus = async (report: InfrastructureReport, status: ReportStatus) => {
    if (report.status === status || updating) return;
    setUpdating(report.id);
    setError(null);
    try {
      const updated = await updateStaffReportStatus(report.id, status);
      setReports((current) =>
        current.map((item) => (item.id === report.id ? updated : item)),
      );
      setHistory((current) => {
        const next = new Map(current);
        next.set(report.id, [
          {
            clientId: report.id,
            status,
            changedAt: new Date().toISOString(),
          },
          ...(next.get(report.id) ?? []),
        ]);
        return next;
      });
    } catch (updateError) {
      setError(
        updateError instanceof Error
          ? updateError.message
          : 'Status belum dapat diperbarui.',
      );
    } finally {
      setUpdating(null);
    }
  };

  if (roleLoading || (!staff && !error)) {
    return (
      <SafeAreaView style={ui.screen}>
        <View style={styles.center}>
          <Text style={ui.hint}>Memeriksa akses petugas…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={ui.screen} edges={['top', 'left', 'right']}>
      <FlatList
        data={visible}
        keyExtractor={(report) => report.id}
        contentContainerStyle={ui.container}
        refreshing={refreshing}
        onRefresh={() => void loadReports(true)}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={7}
        removeClippedSubviews
        ListHeaderComponent={
          <View style={styles.sections}>
            <View style={ui.between}>
              <View style={{ flex: 1 }}>
                <Text style={ui.eyebrow}>RUANG OPERASIONAL</Text>
                <Text style={[ui.title, { marginTop: 6 }]}>Dashboard petugas</Text>
                <Text style={ui.subtitle}>
                  Tinjau laporan warga dan perbarui status penanganannya.
                </Text>
              </View>
              <View style={styles.staffBadge}>
                <Text style={styles.staffBadgeText}>PETUGAS</Text>
              </View>
            </View>
            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryNumber}>{reports.length}</Text>
                <Text style={styles.summaryLabel}>Total laporan</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={[styles.summaryNumber, styles.summaryWarm]}>
                  {reports.filter((report) => report.status === 'Baru').length}
                </Text>
                <Text style={styles.summaryLabel}>Perlu ditinjau</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={[styles.summaryNumber, styles.summaryGreen]}>
                  {reports.filter((report) => report.status === 'Selesai').length}
                </Text>
                <Text style={styles.summaryLabel}>Selesai</Text>
              </View>
            </View>
            {error && (
              <Notice error action="Coba lagi" onAction={() => void loadReports()}>
                {error}
              </Notice>
            )}
            <SearchField value={query} onChangeText={setQuery} />
            <View style={ui.wrap}>
              {['Semua', ...REPORT_STATUSES].map((status) => (
                <Chip
                  key={status}
                  label={status}
                  selected={statusFilter === status}
                  onPress={() => setStatusFilter(status)}
                />
              ))}
            </View>
            <View style={ui.between}>
              <Text style={ui.sectionTitle}>{visible.length} laporan ditampilkan</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.replace('/')}
              >
                <Text style={styles.backLink}>Kembali ke Jelajahi</Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton rows={3} />
          ) : (
            <EmptyState
              title="Belum ada laporan"
              description="Laporan yang sesuai filter akan muncul di sini."
            />
          )
        }
        renderItem={({ item }) => (
          <View style={styles.reportItem}>
            <ReportDetailCard report={item} showActions={false} />
            <View style={styles.statusPanel}>
              <View style={ui.between}>
                <Text style={styles.statusTitle}>Perbarui status</Text>
                {updating === item.id && <Text style={ui.hint}>Menyimpan…</Text>}
              </View>
              <View style={ui.wrap}>
                {REPORT_STATUSES.map((status) => (
                  <Chip
                    key={status}
                    label={status}
                    selected={item.status === status}
                    onPress={() => void changeStatus(item, status)}
                  />
                ))}
              </View>
              {(history.get(item.id)?.length ?? 0) > 0 && (
                <View style={styles.historyPanel}>
                  <Text style={styles.historyTitle}>Riwayat status</Text>
                  {history.get(item.id)?.slice(0, 4).map((event) => (
                    <View key={`${event.changedAt}-${event.status}`} style={styles.historyRow}>
                      <Text style={styles.historyStatus}>{event.status}</Text>
                      <Text style={ui.hint}>
                        {new Date(event.changedAt).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}
      />
      <AppBottomNav active="account" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  sections: { gap: 18 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  staffBadge: {
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 13,
    backgroundColor: colors.dark,
  },
  staffBadgeText: { color: colors.lime, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  summaryRow: { flexDirection: 'row', gap: 9 },
  summaryCard: {
    flex: 1,
    minHeight: 76,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
  },
  summaryNumber: { color: colors.ink, fontSize: 23, fontWeight: '900' },
  summaryWarm: { color: colors.amber },
  summaryGreen: { color: colors.green },
  summaryLabel: { color: colors.muted, fontSize: 10, marginTop: 4 },
  backLink: { color: colors.green, fontSize: 12, fontWeight: '800' },
  reportItem: { gap: 10, marginBottom: 14 },
  statusPanel: {
    gap: 10,
    padding: 14,
    borderRadius: 17,
    backgroundColor: colors.mint,
  },
  statusTitle: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  historyPanel: {
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#D7E6D8',
  },
  historyTitle: { color: colors.ink, fontSize: 12, fontWeight: '800' },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  historyStatus: { color: colors.green, fontSize: 12, fontWeight: '700' },
});
