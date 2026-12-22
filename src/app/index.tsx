import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBottomNav } from '@/components/AppBottomNav';
import ReportMapSurface from '@/components/ReportMapSurface';
import { ReportDetailCard } from '@/components/ReportDetailCard';
import {
  Button,
  Chip,
  EmptyState,
  Notice,
  ScreenSkeleton,
  SearchField,
} from '@/components/Ui';
import { colors, ui } from '@/constants/theme';
import { CATEGORY_STYLE } from '@/constants/map';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { useReports } from '@/hooks/useReports';
import { useAuth } from '@/hooks/useAuth';
import { CATEGORIES, matchesSearch } from '@/utils/reports';
import { haversineDistanceMeters } from '@/utils/distance';
import type { ReportCategory } from '@/types/report';

export default function MapScreen() {
  const params = useLocalSearchParams<{ report?: string }>();
  const [category, setCategory] = useState<ReportCategory | 'Semua'>('Semua');
  const [query, setQuery] = useState('');
  const [demo, setDemo] = useState(true);
  const [highOnly, setHighOnly] = useState(false);
  const [nearest, setNearest] = useState(false);
  const [mode, setMode] = useState<'map' | 'list'>(
    Platform.OS === 'web' ? 'list' : 'map',
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [centerRequest, setCenterRequest] = useState(0);
  const { reports, localReports, error, retry, hydrated, online } = useReports();
  const { user } = useAuth();
  const location = useLocationTracking();
  const firstName = String(
    user?.user_metadata.full_name ?? user?.email?.split('@')[0] ?? 'Warga',
  ).split(' ')[0];
  const highRiskCount = localReports.filter((report) => report.hazard === 'Tinggi').length;
  const pendingCount = localReports.filter(
    (report) => report.sync?.status !== 'synced',
  ).length;
  const visible = useMemo(() => {
    const filtered = reports.filter(
      (r) =>
        (demo || r.source === 'warga') &&
        (category === 'Semua' || r.category === category) &&
        (!highOnly || r.hazard === 'Tinggi') &&
        matchesSearch(r, query),
    );
    if (nearest && location.coordinate) {
      const origin = location.coordinate;
      filtered.sort(
        (a, b) =>
          haversineDistanceMeters(origin, a.coordinate) -
          haversineDistanceMeters(origin, b.coordinate),
      );
    }
    return filtered;
  }, [category, demo, highOnly, location.coordinate, nearest, query, reports]);
  const paramSelectedId =
    typeof params.report === 'string' &&
    reports.some((report) => report.id === params.report)
      ? params.report
      : null;
  const activeMode = paramSelectedId
    ? Platform.OS === 'web'
      ? 'list'
      : 'map'
    : mode;
  const selected =
    visible.find((r) => r.id === (paramSelectedId ?? selectedId)) ?? visible[0];
  const reset = useCallback(() => {
    setQuery('');
    setCategory('Semua');
    setHighOnly(false);
  }, []);
  const locate = useCallback(() => {
    if (location.permission === 'denied' && !location.canAskAgain)
      void location.openLocationSettings();
    else if (!location.tracking) void location.startTracking();
    else setCenterRequest((n) => n + 1);
  }, [location]);
  return (
    <SafeAreaView style={ui.screen} edges={['top', 'left', 'right']}>
      <FlatList
        data={activeMode === 'list' ? visible : []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={ui.container}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        removeClippedSubviews={Platform.OS !== 'web'}
        ListHeaderComponent={
          <View style={styles.sections}>
            <View style={styles.dashboardHeader}>
              <View style={styles.dashboardCopy}>
                <Text style={ui.eyebrow}>LAPORKEUN · DASHBOARD WARGA</Text>
                <Text style={styles.greeting}>Halo, {firstName}</Text>
                <Text style={styles.greetingCaption}>
                  Pantau kondisi sekitar dan bantu kota bergerak.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Buka akun"
                onPress={() => router.navigate('/account')}
                style={styles.profileBubble}
              >
                <Text style={styles.profileBubbleText}>
                  {firstName.slice(0, 1).toUpperCase()}
                </Text>
              </Pressable>
            </View>
            <View style={styles.connectionRow}>
              <View style={[styles.connectionDot, !online && styles.connectionDotOffline]} />
              <Text style={styles.connectionText}>
                {online ? 'Tersambung · sinkronisasi aktif' : 'Mode offline · laporan tetap tersimpan'}
              </Text>
            </View>
            {activeMode === 'list' && (
              <View style={styles.hero}>
                <Text style={styles.heroEyebrow}>
                  LANGKAH KECIL, DAMPAK BAIK
                </Text>
                <Text style={styles.heroTitle}>
                  Lingkungan lebih baik,{'\n'}dimulai dari kita.
                </Text>
                <Text style={styles.heroCopy}>
                  Tandai masalah di sekitar. Simpan laporan, bantu perubahan.
                </Text>
                <View style={styles.heroBottom}>
                  <View>
                    <Text style={styles.heroNumber}>
                      {String(localReports.length).padStart(2, '0')}
                    </Text>
                    <Text style={styles.heroCaption}>laporan Anda</Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => router.navigate('/report')}
                    style={styles.heroButton}
                  >
                    <Text style={styles.heroButtonText}>+ Buat laporan</Text>
                  </Pressable>
                </View>
                <Text style={styles.heroFootnote}>
                  Laporan aman di perangkat dan akan dikirim saat koneksi tersedia.
                </Text>
              </View>
            )}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{localReports.length}</Text>
                <Text style={styles.statLabel}>Laporan saya</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={[styles.statNumber, styles.statNumberWarm]}>{highRiskCount}</Text>
                <Text style={styles.statLabel}>Bahaya tinggi</Text>
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statNumber}>{pendingCount}</Text>
                <Text style={styles.statLabel}>Menunggu kirim</Text>
              </View>
            </View>
            {error && (
              <Notice
                error
                action="Coba muat ulang"
                onAction={() => void retry()}
              >
                {error}
              </Notice>
            )}
            <View>
              <Text style={ui.eyebrow}>JELAJAHI SEKITAR</Text>
              <Text style={[ui.sectionTitle, { marginTop: 5 }]}>
                Apa yang terjadi hari ini?
              </Text>
            </View>
            <SearchField value={query} onChangeText={setQuery} />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              {(['Semua', ...CATEGORIES] as const).map((item) => (
                <Chip
                  key={item}
                  label={item === 'Semua' ? item : CATEGORY_STYLE[item].short}
                  selected={category === item}
                  onPress={() => setCategory(item)}
                />
              ))}
            </ScrollView>
            <View style={ui.wrap}>
              <Chip
                label="Bahaya tinggi"
                selected={highOnly}
                onPress={() => setHighOnly(!highOnly)}
              />
              {location.coordinate && (
                <Chip
                  label="Terdekat"
                  selected={nearest}
                  onPress={() => setNearest(!nearest)}
                />
              )}
            </View>
            <View style={ui.between}>
              <View style={{ flex: 1 }}>
                <Text style={styles.filterLabel}>Tampilkan data contoh</Text>
                <Text style={ui.hint}>5 titik simulasi di Bandung</Text>
              </View>
              <Switch
                accessibilityLabel="Tampilkan data contoh"
                value={demo}
                onValueChange={setDemo}
                trackColor={{ false: colors.line, true: colors.green }}
                thumbColor="#FFFFFF"
              />
            </View>
            <View style={ui.between}>
              <Text style={ui.sectionTitle}>{visible.length} laporan</Text>
              {Platform.OS !== 'web' && (
                <View style={ui.row}>
                  <Chip
                    label="Peta"
                    selected={activeMode === 'map'}
                    onPress={() => setMode('map')}
                  />
                  <Chip
                    label="Daftar"
                    selected={activeMode === 'list'}
                    onPress={() => setMode('list')}
                  />
                </View>
              )}
            </View>
            <Button
              title={
                location.loading
                  ? 'Membaca lokasi…'
                  : location.permission === 'denied' && !location.canAskAgain
                    ? 'Buka pengaturan lokasi'
                    : location.tracking
                      ? 'Pusatkan ke lokasi saya'
                      : 'Gunakan lokasi saya'
              }
              loading={location.loading}
              onPress={locate}
              variant="secondary"
            />
            {location.error && <Notice error>{location.error}</Notice>}
            {!hydrated && !error && <ScreenSkeleton rows={2} />}
            {activeMode === 'map' && (
              <>
                <View style={styles.map}>
                  <ReportMapSurface
                    reports={visible}
                    selectedId={selected?.id ?? null}
                    onSelectReport={setSelectedId}
                    userCoordinate={location.coordinate}
                    hasLocationPermission={location.permission === 'granted'}
                    tracking={location.tracking}
                    centerRequest={centerRequest}
                  />
                </View>
                {selected && (
                  <ReportDetailCard
                    report={selected}
                    userCoordinate={location.coordinate}
                  />
                )}
              </>
            )}
            {visible.length === 0 && (
              <EmptyState
                title="Belum ada laporan yang cocok"
                description="Coba kata kunci atau kategori lain, atau buat laporan pertama Anda."
                action="Reset pencarian & filter"
                onAction={reset}
              />
            )}
          </View>
        }
        renderItem={({ item }) => (
          <ReportDetailCard
            report={item}
            userCoordinate={location.coordinate}
          />
        )}
        ListFooterComponent={
          <Text style={styles.footer}>
            Setiap laporan adalah langkah untuk kota yang lebih baik.
          </Text>
        }
      />
      <AppBottomNav active="map" />
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  sections: { gap: 18 },
  dashboardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingTop: 4,
  },
  dashboardCopy: { flex: 1, gap: 4 },
  greeting: {
    color: colors.ink,
    fontSize: 28,
    lineHeight: 33,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  greetingCaption: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  profileBubble: {
    width: 48,
    height: 48,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lime,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: colors.dark,
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  profileBubbleText: { color: colors.dark, fontSize: 18, fontWeight: '900' },
  connectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2FA66D',
  },
  connectionDotOffline: { backgroundColor: colors.amber },
  connectionText: { color: colors.muted, fontSize: 11, fontWeight: '700' },
  statsRow: { flexDirection: 'row', gap: 9 },
  statCard: {
    flex: 1,
    minHeight: 78,
    justifyContent: 'center',
    paddingHorizontal: 13,
    paddingVertical: 12,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
  },
  statNumber: {
    color: colors.green,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '900',
    letterSpacing: -0.7,
  },
  statNumberWarm: { color: colors.amber },
  statLabel: { color: colors.muted, fontSize: 10, lineHeight: 14, marginTop: 4 },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: colors.green,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandLetter: { color: colors.lime, fontSize: 26, fontWeight: '900' },
  brand: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  brandCaption: {
    color: colors.muted,
    fontSize: 8,
    letterSpacing: 1,
    fontWeight: '700',
    marginTop: 3,
  },
  localBadge: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: colors.mint,
  },
  localText: { color: colors.green, fontSize: 11, fontWeight: '700' },
  hero: {
    backgroundColor: colors.dark,
    borderRadius: 25,
    padding: 23,
    overflow: 'hidden',
  },
  heroEyebrow: {
    color: colors.lime,
    fontSize: 9,
    letterSpacing: 1.4,
    fontWeight: '800',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 27,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginTop: 13,
  },
  heroCopy: {
    color: '#C0D6C9',
    fontSize: 13,
    lineHeight: 20,
    maxWidth: 330,
    marginTop: 10,
  },
  heroBottom: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 16,
    marginTop: 23,
  },
  heroNumber: {
    color: colors.lime,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -1,
  },
  heroCaption: { color: '#C0D6C9', fontSize: 11, marginTop: 2 },
  heroButton: {
    backgroundColor: colors.lime,
    borderRadius: 14,
    minHeight: 48,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  heroButtonText: { color: colors.dark, fontSize: 13, fontWeight: '800' },
  heroFootnote: {
    color: '#B5CFBF',
    fontSize: 10,
    lineHeight: 16,
    marginTop: 18,
  },
  chips: { gap: 8 },
  filterLabel: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  map: {
    height: 340,
    borderRadius: 23,
    overflow: 'hidden',
    backgroundColor: colors.mint,
  },
  footer: {
    color: colors.muted,
    fontSize: 12,
    textAlign: 'center',
    paddingVertical: 8,
    lineHeight: 18,
  },
});
