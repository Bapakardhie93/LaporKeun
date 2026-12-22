import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBottomNav } from '@/components/AppBottomNav';
import { ReportDetailCard } from '@/components/ReportDetailCard';
import {
  Button,
  Chip,
  ConfirmDialog,
  EmptyState,
  Notice,
  ScreenSkeleton,
  SearchField,
} from '@/components/Ui';
import { colors, ui } from '@/constants/theme';
import { useReports } from '@/hooks/useReports';
import { matchesSearch, REPORT_STATUSES } from '@/utils/reports';

export default function MyReportsScreen() {
  const {
    localReports,
    draft,
    hydrated,
    error,
    retry,
    removeReport,
    discardDraft,
    syncNow,
    online,
  } = useReports();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState('Semua');
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const pendingCount = localReports.filter(
    (report) => report.sync?.status !== 'synced',
  ).length;
  const runSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await syncNow(true);
    } finally {
      setSyncing(false);
    }
  };
  const filtered = localReports.filter(
    (r) =>
      matchesSearch(r, query) &&
      (filter === 'Semua' || r.hazard === 'Tinggi') &&
      (statusFilter === 'Semua' || r.status === statusFilter),
  );
  const confirmDelete = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    setActionError(null);
    try {
      if (deleting === 'draft') await discardDraft();
      else await removeReport(deleting);
      setDeleting(null);
    } catch (e) {
      setDeleting(null);
      setActionError(
        e instanceof Error ? e.message : 'Belum dapat dihapus. Coba lagi.',
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={ui.screen} edges={['top', 'left', 'right']}>
      <FlatList
        data={filtered}
        keyExtractor={(r) => r.id}
        contentContainerStyle={ui.container}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={7}
        removeClippedSubviews
        ListHeaderComponent={
          <View style={styles.sections}>
            <View>
              <Text style={ui.eyebrow}>JEJAK KONTRIBUSI</Text>
              <Text style={[ui.title, { marginTop: 6 }]}>Laporan saya</Text>
              <Text style={ui.subtitle}>
                Catatan kecil Anda untuk lingkungan yang lebih baik.
              </Text>
            </View>
            <View style={styles.summary}>
              <View style={styles.stat}>
                <Text style={styles.number}>{localReports.length}</Text>
                <Text style={styles.statLabel}>Tersimpan</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.number}>
                  {localReports.filter((r) => r.hazard === 'Tinggi').length}
                </Text>
                <Text style={styles.statLabel}>Bahaya tinggi</Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.number}>{draft ? '01' : '00'}</Text>
                <Text style={styles.statLabel}>Draft</Text>
              </View>
            </View>
            <Notice
              action={pendingCount && online ? 'Kirim sekarang' : undefined}
              onAction={pendingCount && online ? () => void runSync() : undefined}
            >
              {pendingCount
                ? online
                  ? `${pendingCount} laporan menunggu sinkronisasi. Pengiriman akan berjalan otomatis.`
                  : `${pendingCount} laporan tersimpan aman di perangkat. Menunggu koneksi internet.`
                : 'Semua laporan sudah tersinkron ke server.'}
            </Notice>
            {localReports.some((report) => report.sync?.status === 'failed') && (
              <Button
                title="Coba kirim ulang laporan gagal"
                variant="secondary"
                loading={syncing}
                onPress={() => void runSync()}
              />
            )}
            {error && (
              <Notice
                error
                action="Coba muat ulang"
                onAction={() => void retry()}
              >
                {error}
              </Notice>
            )}
            {actionError && <Notice error>{actionError}</Notice>}
            {draft && (
              <View style={styles.draft}>
                <View style={ui.between}>
                  <Text style={ui.eyebrow}>LANJUTKAN DRAFT</Text>
                  <Text style={ui.hint}>Belum selesai</Text>
                </View>
                <Text style={ui.sectionTitle}>
                  {draft.title || 'Laporan tanpa judul'}
                </Text>
                <Text style={ui.hint}>
                  {draft.description ||
                    'Lengkapi detail laporan saat Anda siap.'}
                </Text>
                <Button
                  title="Lanjutkan menulis"
                  onPress={() => router.push('/report')}
                />
                <Button
                  title="Hapus draft"
                  variant="secondary"
                  onPress={() => setDeleting('draft')}
                />
              </View>
            )}
            <SearchField value={query} onChangeText={setQuery} />
            <View style={ui.wrap}>
              {['Semua', 'Bahaya tinggi'].map((item) => (
                <Chip
                  key={item}
                  label={item}
                  selected={filter === item}
                  onPress={() => setFilter(item)}
                />
              ))}
            </View>
            <View style={styles.filterGroup}>
              <Text style={styles.filterLabel}>Status laporan</Text>
              <View style={ui.wrap}>
                {['Semua', ...REPORT_STATUSES].map((item) => (
                  <Chip
                    key={item}
                    label={item}
                    selected={statusFilter === item}
                    onPress={() => setStatusFilter(item)}
                  />
                ))}
              </View>
            </View>
            <View style={ui.between}>
              <Text style={ui.sectionTitle}>
                {filtered.length} laporan tersimpan
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.navigate('/report')}
                style={styles.add}
              >
                <Text style={styles.addText}>+ Baru</Text>
              </Pressable>
            </View>
          </View>
        }
        ListEmptyComponent={
          !hydrated ? (
            error ? (
              <Notice error>Laporan belum dapat ditampilkan.</Notice>
            ) : (
              <ScreenSkeleton rows={3} />
            )
          ) : (
            <EmptyState
              title={
                localReports.length
                  ? 'Tidak ada hasil'
                  : 'Mulai dari sekitar Anda'
              }
              description={
                localReports.length
                  ? 'Ubah kata kunci atau filter untuk menemukan laporan.'
                  : 'Jalan rusak, genangan, atau fasilitas yang perlu diperbaiki? Catat di sini.'
              }
              action={
                localReports.length ? 'Reset filter' : 'Buat laporan pertama'
              }
              onAction={() => {
                if (localReports.length) {
                  setQuery('');
                  setFilter('Semua');
                  setStatusFilter('Semua');
                } else router.navigate('/report');
              }}
            />
          )
        }
        renderItem={({ item }) => (
          <View style={{ gap: 8 }}>
            <ReportDetailCard
              report={item}
              onOpenMap={() =>
                router.navigate({ pathname: '/', params: { report: item.id } })
              }
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Hapus laporan ${item.title}`}
              onPress={() => setDeleting(item.id)}
              style={styles.delete}
            >
              <Text style={styles.deleteText}>Hapus laporan</Text>
            </Pressable>
          </View>
        )}
      />
      <AppBottomNav active="mine" />
      <ConfirmDialog
        visible={deleting !== null}
        title={deleting === 'draft' ? 'Hapus draft ini?' : 'Hapus laporan ini?'}
        description="Catatan dan foto lokal akan dihapus. Tindakan ini tidak dapat dibatalkan."
        busy={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={() => void confirmDelete()}
      />
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  sections: { gap: 20 },
  summary: {
    flexDirection: 'row',
    backgroundColor: colors.dark,
    borderRadius: 23,
    paddingVertical: 23,
  },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  number: {
    fontSize: 32,
    color: colors.lime,
    fontWeight: '800',
    letterSpacing: -1,
  },
  statLabel: { fontSize: 11, color: '#C0D6C9', marginTop: 5 },
  draft: {
    backgroundColor: '#EEF4E4',
    borderWidth: 1,
    borderColor: '#D9E5C7',
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  add: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  addText: { color: colors.green, fontSize: 14, fontWeight: '800' },
  filterGroup: { gap: 8 },
  filterLabel: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  delete: {
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
  },
  deleteText: { color: colors.red, fontSize: 12, fontWeight: '700' },
});
