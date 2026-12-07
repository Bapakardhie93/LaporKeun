import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBottomNav } from '@/components/AppBottomNav';
import { Button, Chip, EmptyState, Notice } from '@/components/Ui';
import { colors, ui } from '@/constants/theme';
import { CATEGORY_STYLE } from '@/constants/map';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { useReports } from '@/hooks/useReports';
import {
  CATEGORIES,
  EMPTY_DRAFT,
  HAZARDS,
  createReportId,
} from '@/utils/reports';
import { isValidCoordinate } from '@/utils/distance';
import type { InfrastructureReport, ReportDraft } from '@/types/report';

export default function ReportScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  const store = useReports();
  const existing = store.localReports.find((r) => r.id === id);
  return (
    <SafeAreaView style={ui.screen} edges={['top', 'left', 'right']}>
      {!store.hydrated ? (
        <View style={ui.container}>
          <Notice
            error={!!store.error}
            action={store.error ? 'Coba muat ulang' : undefined}
            onAction={() => void store.retry()}
          >
            {store.error ?? 'Menyiapkan form laporan…'}
          </Notice>
        </View>
      ) : id && !existing ? (
        <View style={ui.container}>
          <EmptyState
            title="Laporan tidak ditemukan"
            description="Laporan ini mungkin sudah dihapus dari perangkat."
            action="Kembali ke laporan saya"
            onAction={() => router.dismissTo('/my-reports')}
          />
        </View>
      ) : (
        <ReportEditor
          key={id ?? 'new'}
          existing={existing}
          initial={existing ?? store.draft ?? EMPTY_DRAFT}
        />
      )}
      <AppBottomNav active="report" />
    </SafeAreaView>
  );
}

function ReportEditor({
  existing,
  initial,
}: {
  existing?: InfrastructureReport;
  initial: ReportDraft;
}) {
  const store = useReports();
  const location = useLocationTracking();
  const [form, setForm] = useState<ReportDraft>({ ...initial });
  const [latitude, setLatitude] = useState(
    initial.coordinate?.latitude.toString() ?? '',
  );
  const [longitude, setLongitude] = useState(
    initial.coordinate?.longitude.toString() ?? '',
  );
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState<'report' | 'draft' | 'photo' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const saving = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const patch = (value: Partial<ReportDraft>) => {
    setForm((current) => ({ ...current, ...value }));
    setNotice(null);
  };
  const coordinate =
    latitude.trim() && longitude.trim()
      ? {
          latitude: Number(latitude.replace(',', '.')),
          longitude: Number(longitude.replace(',', '.')),
        }
      : undefined;
  const coordinateValid = coordinate && isValidCoordinate(coordinate);
  const showError = (message: string) => {
    setError(message);
    scroll.current?.scrollTo({ y: 0, animated: true });
  };
  const pickPhoto = async (camera: boolean) => {
    if (saving.current) return;
    saving.current = true;
    setBusy('photo');
    setError(null);
    try {
      if (camera && Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted)
          throw new Error(
            'Izin kamera belum diberikan. Izinkan kamera di pengaturan perangkat, atau pilih foto dari galeri.',
          );
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.75,
      };
      const result = await (camera
        ? ImagePicker.launchCameraAsync(options)
        : ImagePicker.launchImageLibraryAsync(options));
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024)
        throw new Error(
          'Foto terlalu besar. Pilih gambar berukuran maksimal 5 MB.',
        );
      if (asset.mimeType && !asset.mimeType.startsWith('image/'))
        throw new Error('Pilih berkas gambar.');
      patch({ photoUri: asset.uri });
    } catch (e) {
      showError(
        e instanceof Error
          ? e.message
          : 'Foto tidak dapat dibuka. Silakan coba lagi.',
      );
    } finally {
      setBusy(null);
      saving.current = false;
    }
  };
  const fillCurrentLocation = async () => {
    setError(null);
    if (location.permission === 'denied' && !location.canAskAgain) {
      await location.openLocationSettings();
      return;
    }
    const point = await location.startTracking();
    if (point) {
      setLatitude(String(point.latitude));
      setLongitude(String(point.longitude));
      setNotice(
        'Lokasi berhasil diisi. Pastikan titik sesuai lokasi kejadian.',
      );
    }
  };
  const submit = async (asDraft: boolean) => {
    if (saving.current) return;
    setError(null);
    setInvalid(!asDraft);
    if (
      !asDraft &&
      (!form.title.trim() || !form.description.trim() || !coordinateValid)
    ) {
      showError(
        'Lengkapi judul, deskripsi, dan lokasi kejadian sebelum menyimpan laporan.',
      );
      return;
    }
    if ((latitude.trim() || longitude.trim()) && !coordinateValid) {
      showError(
        'Koordinat belum valid. Isi lintang −90 hingga 90 dan bujur −180 hingga 180.',
      );
      return;
    }
    if (
      asDraft &&
      !form.title.trim() &&
      !form.description.trim() &&
      !form.photoUri &&
      !coordinate
    ) {
      showError(
        'Tulis judul, deskripsi, atau tambahkan foto sebelum menyimpan draft.',
      );
      return;
    }
    saving.current = true;
    setBusy(asDraft ? 'draft' : 'report');
    const payload: ReportDraft = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      coordinate,
    };
    try {
      if (asDraft) await store.saveDraft(payload);
      else
        await store.saveReport(
          {
            ...payload,
            coordinate: coordinate!,
            id: existing?.id ?? createReportId(),
            status: existing?.status ?? 'Baru',
            reportedAt: existing?.reportedAt ?? new Date().toISOString(),
            source: 'warga',
          },
          !existing,
          !!existing,
        );
      router.dismissTo('/my-reports');
    } catch (e) {
      showError(
        e instanceof Error
          ? e.message
          : 'Laporan belum tersimpan. Silakan coba lagi.',
      );
    } finally {
      saving.current = false;
      setBusy(null);
    }
  };
  const readyCount = [
    !!form.title.trim() && !!form.description.trim(),
    !!form.photoUri,
    !!coordinateValid,
  ].filter(Boolean).length;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={scroll}
        contentContainerStyle={ui.container}
        keyboardShouldPersistTaps="handled"
      >
        <View>
          <Text style={ui.eyebrow}>
            {existing ? 'PERBARUI CATATAN' : 'SUARA UNTUK LINGKUNGAN'}
          </Text>
          <Text style={[ui.title, { marginTop: 6 }]}>
            {existing ? 'Edit laporan' : 'Buat laporan'}
          </Text>
          <Text style={ui.subtitle}>
            Ceritakan kondisinya. Perubahan dimulai dari informasi yang jelas.
          </Text>
        </View>
        <View style={styles.progress}>
          <View style={ui.between}>
            <Text style={styles.progressTitle}>Detail · Foto · Lokasi</Text>
            <Text style={ui.hint}>{readyCount}/3 terisi</Text>
          </View>
          <View style={ui.row}>
            {[0, 1, 2].map((step) => (
              <View
                key={step}
                style={[
                  styles.progressBar,
                  step < readyCount && { backgroundColor: colors.green },
                ]}
              />
            ))}
          </View>
          <Text style={ui.hint}>
            Foto opsional. Detail dan lokasi wajib untuk laporan.
          </Text>
        </View>
        {!existing && store.draft && (
          <Notice>
            Draft tersimpan Anda sudah dimuat. Lanjutkan kapan pun Anda siap.
          </Notice>
        )}
        {error && <Notice error>{error}</Notice>}
        {notice && <Notice>{notice}</Notice>}
        <View style={ui.card}>
          <View style={ui.row}>
            <Text style={styles.step}>01</Text>
            <Text style={ui.sectionTitle}>Apa masalahnya?</Text>
          </View>
          <Text style={ui.hint}>Pilih kategori yang paling sesuai.</Text>
          <View style={ui.wrap}>
            {CATEGORIES.map((category) => (
              <Chip
                key={category}
                label={`${CATEGORY_STYLE[category].symbol} ${CATEGORY_STYLE[category].short}`}
                selected={form.category === category}
                onPress={() => patch({ category })}
              />
            ))}
          </View>
          <Text style={styles.selectedCategory}>{form.category}</Text>
          <View>
            <Text style={ui.label}>Judul laporan *</Text>
            <TextInput
              accessibilityLabel="Judul laporan"
              editable={!busy}
              value={form.title}
              onChangeText={(title) => patch({ title })}
              placeholder="Contoh: Jalan berlubang dekat sekolah"
              placeholderTextColor={colors.muted}
              style={[
                ui.input,
                invalid && !form.title.trim() && styles.invalid,
              ]}
              maxLength={80}
            />
            <Text style={styles.counter}>{form.title.length}/80</Text>
          </View>
          <View>
            <Text style={ui.label}>Ceritakan kondisinya *</Text>
            <TextInput
              accessibilityLabel="Deskripsi laporan"
              editable={!busy}
              value={form.description}
              onChangeText={(description) => patch({ description })}
              placeholder="Apa yang terjadi? Sebutkan patokan lokasi dan dampaknya."
              placeholderTextColor={colors.muted}
              style={[
                ui.input,
                styles.textarea,
                invalid && !form.description.trim() && styles.invalid,
              ]}
              multiline
              textAlignVertical="top"
              maxLength={400}
            />
            <Text style={styles.counter}>{form.description.length}/400</Text>
          </View>
          <View>
            <Text style={ui.label}>Tingkat bahaya</Text>
            <View style={ui.wrap}>
              {HAZARDS.map((hazard) => (
                <Chip
                  key={hazard}
                  label={
                    hazard === 'Tinggi'
                      ? '■ Tinggi'
                      : hazard === 'Sedang'
                        ? '▲ Sedang'
                        : '● Rendah'
                  }
                  selected={form.hazard === hazard}
                  onPress={() => patch({ hazard })}
                />
              ))}
            </View>
            <Text style={[ui.hint, { marginTop: 10 }]}>
              {form.hazard === 'Tinggi'
                ? 'Berisiko langsung terhadap keselamatan warga.'
                : form.hazard === 'Sedang'
                  ? 'Mengganggu aktivitas dan perlu ditangani.'
                  : 'Gangguan ringan yang tetap perlu diperhatikan.'}
            </Text>
          </View>
        </View>
        <View style={ui.card}>
          <View style={ui.row}>
            <Text style={styles.step}>02</Text>
            <Text style={ui.sectionTitle}>Tambahkan foto</Text>
          </View>
          <Text style={ui.hint}>
            Bantu jelaskan kondisi. Opsional, maksimal 5 MB.
          </Text>
          {form.photoUri ? (
            <>
              <Image
                source={{ uri: form.photoUri }}
                accessibilityLabel="Pratinjau foto laporan"
                style={styles.photo}
              />
              <Button
                title="Hapus foto"
                variant="secondary"
                disabled={!!busy}
                onPress={() => patch({ photoUri: undefined })}
              />
            </>
          ) : (
            <View style={styles.photoPlaceholder}>
              <Text style={styles.photoSymbol}>▧</Text>
              <Text style={styles.photoLabel}>
                Satu foto, cerita lebih jelas
              </Text>
              <Text style={ui.hint}>Ambil dari jarak yang aman.</Text>
            </View>
          )}
          <View style={ui.row}>
            <View style={{ flex: 1 }}>
              <Button
                title="Kamera"
                variant="secondary"
                disabled={!!busy}
                onPress={() => void pickPhoto(true)}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="Galeri"
                variant="secondary"
                disabled={!!busy}
                onPress={() => void pickPhoto(false)}
              />
            </View>
          </View>
          {busy === 'photo' && <Text style={ui.hint}>Membuka foto…</Text>}
        </View>
        <View style={ui.card}>
          <View style={ui.row}>
            <Text style={styles.step}>03</Text>
            <Text style={ui.sectionTitle}>Lokasi kejadian *</Text>
          </View>
          <Text style={ui.hint}>
            Gunakan posisi Anda jika berada di lokasi, atau isi koordinat secara
            manual.
          </Text>
          {coordinateValid && (
            <View style={styles.coordinate}>
              <Text style={styles.coordinateTitle}>⌖ Titik laporan siap</Text>
              <Text style={ui.hint}>
                {coordinate.latitude.toFixed(5)},{' '}
                {coordinate.longitude.toFixed(5)}
              </Text>
            </View>
          )}
          <Button
            title={
              location.permission === 'denied' && !location.canAskAgain
                ? 'Buka pengaturan lokasi'
                : 'Gunakan lokasi saya'
            }
            variant="secondary"
            loading={location.loading}
            disabled={!!busy}
            onPress={() => void fillCurrentLocation()}
          />
          {location.error && <Notice error>{location.error}</Notice>}
          <Button
            title={manual ? 'Tutup koordinat manual' : 'Isi koordinat manual'}
            variant="secondary"
            onPress={() => setManual(!manual)}
          />
          {manual && (
            <View style={{ gap: 12 }}>
              <View>
                <Text style={ui.label}>Lintang (latitude)</Text>
                <TextInput
                  accessibilityLabel="Lintang"
                  editable={!busy}
                  value={latitude}
                  onChangeText={setLatitude}
                  placeholder="Contoh: -6.9175"
                  placeholderTextColor={colors.muted}
                  style={ui.input}
                  keyboardType="numbers-and-punctuation"
                />
              </View>
              <View>
                <Text style={ui.label}>Bujur (longitude)</Text>
                <TextInput
                  accessibilityLabel="Bujur"
                  editable={!busy}
                  value={longitude}
                  onChangeText={setLongitude}
                  placeholder="Contoh: 107.6191"
                  placeholderTextColor={colors.muted}
                  style={ui.input}
                  keyboardType="numbers-and-punctuation"
                />
              </View>
              <Text style={ui.hint}>
                Salin koordinat dari aplikasi peta. Lintang −90…90, bujur
                −180…180.
              </Text>
            </View>
          )}
          {invalid && !coordinateValid && (
            <Text style={{ color: colors.red, fontSize: 13 }}>
              Lokasi kejadian wajib diisi.
            </Text>
          )}
        </View>
        <Button
          title={existing ? 'Simpan perubahan' : 'Simpan laporan'}
          loading={busy === 'report'}
          disabled={!!busy || location.loading}
          onPress={() => void submit(false)}
        />
        {!existing && (
          <Button
            title="Simpan sebagai draft"
            variant="secondary"
            loading={busy === 'draft'}
            disabled={!!busy}
            onPress={() => void submit(true)}
          />
        )}
        <Text style={styles.privacy}>
          Laporan dan foto disimpan di perangkat ini, belum dikirim ke petugas.
          Simpan draft sebelum meninggalkan form.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
const styles = StyleSheet.create({
  progress: {
    backgroundColor: colors.mint,
    borderRadius: 18,
    padding: 16,
    gap: 12,
  },
  progressTitle: { color: colors.green, fontSize: 13, fontWeight: '700' },
  progressBar: {
    height: 5,
    flex: 1,
    borderRadius: 3,
    backgroundColor: '#C7DACD',
  },
  step: {
    color: colors.green,
    backgroundColor: colors.mint,
    padding: 9,
    borderRadius: 12,
    fontSize: 12,
    fontWeight: '800',
    overflow: 'hidden',
  },
  selectedCategory: { color: colors.green, fontSize: 12 },
  counter: {
    color: colors.muted,
    fontSize: 11,
    textAlign: 'right',
    marginTop: 5,
  },
  textarea: { minHeight: 120 },
  invalid: { borderColor: colors.red },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 150,
    backgroundColor: '#F5F8F1',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#D1DFCE',
    borderStyle: 'dashed',
    gap: 7,
  },
  photoSymbol: { color: colors.green, fontSize: 35 },
  photoLabel: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  photo: {
    width: '100%',
    height: 210,
    borderRadius: 16,
    backgroundColor: colors.mint,
  },
  coordinate: {
    backgroundColor: colors.mint,
    borderRadius: 14,
    padding: 14,
    gap: 5,
  },
  coordinateTitle: { color: colors.green, fontSize: 14, fontWeight: '700' },
  privacy: {
    color: colors.muted,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 19,
    paddingHorizontal: 8,
  },
});
