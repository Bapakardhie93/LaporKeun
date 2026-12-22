import { router } from 'expo-router';
import { Alert, Image, Share, StyleSheet, Text, View } from 'react-native';
import { memo, useEffect, useState } from 'react';
import { CATEGORY_STYLE, HAZARD_STYLE } from '@/constants/map';
import { colors, ui } from '@/constants/theme';
import { Button } from '@/components/Ui';
import { formatDistance, haversineDistanceMeters } from '@/utils/distance';
import { formatReportDate } from '@/utils/reports';
import type { Coordinate, InfrastructureReport } from '@/types/report';
import { supabase } from '@/services/supabase';

export const ReportDetailCard = memo(function ReportDetailCard({
  report,
  userCoordinate,
  compact = false,
  onOpenMap,
  showActions = true,
}: {
  report: InfrastructureReport;
  userCoordinate?: Coordinate | null;
  compact?: boolean;
  onOpenMap?: () => void;
  showActions?: boolean;
}) {
  const [remotePhoto, setRemotePhoto] = useState<{
    path: string;
    url: string;
  } | null>(null);
  const hazard = HAZARD_STYLE[report.hazard];
  const statuses = ['Baru', 'Dalam penanganan', 'Selesai'] as const;
  const statusIndex = Math.max(0, statuses.indexOf(report.status));
  const syncLabel =
    report.sync?.status === 'synced'
      ? 'Tersinkron ke server'
      : report.sync?.status === 'uploading'
        ? 'Sedang dikirim…'
        : report.sync?.status === 'failed'
        ? report.sync.retryCount >= 5
          ? 'Pengiriman gagal · batas percobaan tercapai'
          : 'Pengiriman gagal · akan dicoba lagi'
          : 'Menunggu koneksi untuk dikirim';
  useEffect(() => {
    let active = true;
    const remotePath = report.sync?.remotePhotoPath;
    if (report.photoUri || !remotePath || report.sync?.status !== 'synced') {
      return () => {
        active = false;
      };
    }
    void supabase.storage
      .from('report-photos')
      .createSignedUrl(remotePath, 60 * 60)
      .then(({ data }) => {
        if (active && data?.signedUrl)
          setRemotePhoto({ path: remotePath, url: data.signedUrl });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [report.photoUri, report.sync?.remotePhotoPath, report.sync?.status]);
  const remotePath = report.sync?.remotePhotoPath;
  const photoSource =
    report.photoUri ??
    (remotePath && remotePhoto?.path === remotePath ? remotePhoto.url : null);
  const shareReport = async () => {
    const message = [
      `LaporKeun: ${report.title}`,
      `${report.category} · Bahaya ${report.hazard}`,
      report.description,
      `Status: ${report.status}`,
      `Lokasi: ${report.coordinate.latitude.toFixed(5)}, ${report.coordinate.longitude.toFixed(5)}`,
      'Laporan ini dibuat melalui LaporKeun.',
    ].join('\n');
    try {
      await Share.share({ message, title: report.title });
    } catch {
      Alert.alert('Belum dapat membagikan', 'Coba lagi sebentar.');
    }
  };
  return (
    <View style={styles.card}>
      {photoSource && !compact && (
        <Image
          source={{ uri: photoSource }}
          accessibilityLabel={`Foto ${report.title}`}
          style={styles.photo}
        />
      )}
      <View style={styles.body}>
        <View style={ui.between}>
          <View style={styles.category}>
            <Text style={styles.categorySymbol}>
              {CATEGORY_STYLE[report.category].symbol}
            </Text>
            <Text style={styles.categoryText}>
              {CATEGORY_STYLE[report.category].short}
            </Text>
          </View>
          <Text
            style={[
              styles.hazard,
              { color: hazard.color, backgroundColor: `${hazard.color}12` },
            ]}
          >
            {hazard.label}
          </Text>
        </View>
        <Text style={styles.title}>{report.title}</Text>
        <Text
          style={styles.description}
          numberOfLines={compact ? 2 : undefined}
        >
          {report.description}
        </Text>
        <View style={styles.meta}>
          <Text style={styles.metaText}>
            {report.source === 'simulasi' ? 'Contoh · ' : ''}
            {report.status}
          </Text>
          {userCoordinate && (
            <Text style={styles.metaText}>
              ↗{' '}
              {formatDistance(
                haversineDistanceMeters(userCoordinate, report.coordinate),
              )}
            </Text>
          )}
        </View>
        <Text style={ui.hint}>
          {formatReportDate(report.reportedAt)}
          {report.source === 'warga'
            ? ` · ${syncLabel}`
            : ' · Simulasi'}
        </Text>
        {report.sync?.status === 'failed' && report.sync.lastError && (
          <Text style={styles.syncError}>
            Alasan pengiriman gagal: {report.sync.lastError}
          </Text>
        )}
        {!compact && (
          <>
            <Text style={ui.hint}>
              {report.coordinate.latitude.toFixed(5)},{' '}
              {report.coordinate.longitude.toFixed(5)}
            </Text>
            <View style={styles.timeline}>
              <Text style={styles.timelineTitle}>Alur penanganan</Text>
              <View style={styles.timelineRow}>
                {statuses.map((status, index) => (
                  <View key={status} style={styles.timelineStep}>
                    <View
                      style={[
                        styles.timelineDot,
                        index <= statusIndex && styles.timelineDotActive,
                      ]}
                    />
                    <Text
                      style={[
                        styles.timelineLabel,
                        index <= statusIndex && styles.timelineLabelActive,
                      ]}
                    >
                      {status}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
            {report.source === 'warga' && showActions && (
              <View style={styles.actions}>
                {onOpenMap && (
                  <View style={styles.actionItem}>
                    <Button
                      title="Lihat di peta"
                      variant="secondary"
                      onPress={onOpenMap}
                    />
                  </View>
                )}
                <View style={styles.actionItem}>
                  <Button
                    title="Edit laporan"
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: '/report',
                        params: { id: report.id },
                      })
                    }
                  />
                </View>
                <View style={styles.actionItem}>
                  <Button
                    title="Bagikan"
                    variant="secondary"
                    onPress={() => void shareReport()}
                  />
                </View>
              </View>
            )}
            {report.source === 'simulasi' && (
              <Button
                title="Bagikan laporan"
                variant="secondary"
                onPress={() => void shareReport()}
              />
            )}
          </>
        )}
      </View>
    </View>
  );
});
const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.line,
  },
  body: { padding: 18, gap: 10 },
  photo: { width: '100%', height: 190, backgroundColor: colors.mint },
  category: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  categorySymbol: { color: colors.green, fontSize: 19 },
  categoryText: { color: colors.green, fontSize: 12, fontWeight: '800' },
  hazard: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  title: {
    color: colors.ink,
    fontSize: 18,
    lineHeight: 25,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  description: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  meta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  metaText: { color: colors.green, fontSize: 12, fontWeight: '700' },
  syncError: { color: colors.red, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actionItem: { flex: 1, minWidth: 140 },
  timeline: {
    backgroundColor: '#F5F8F2',
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  timelineTitle: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  timelineRow: { flexDirection: 'row', gap: 8 },
  timelineStep: { flex: 1, gap: 6 },
  timelineDot: {
    height: 8,
    borderRadius: 8,
    backgroundColor: colors.line,
  },
  timelineDotActive: { backgroundColor: colors.green },
  timelineLabel: { color: colors.muted, fontSize: 10, lineHeight: 14 },
  timelineLabelActive: { color: colors.green, fontWeight: '800' },
});
