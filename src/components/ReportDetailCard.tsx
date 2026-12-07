import { router } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import { CATEGORY_STYLE, HAZARD_STYLE } from '@/constants/map';
import { colors, ui } from '@/constants/theme';
import { Button } from '@/components/Ui';
import { formatDistance, haversineDistanceMeters } from '@/utils/distance';
import { formatReportDate } from '@/utils/reports';
import type { Coordinate, InfrastructureReport } from '@/types/report';

export function ReportDetailCard({
  report,
  userCoordinate,
  compact = false,
  onOpenMap,
}: {
  report: InfrastructureReport;
  userCoordinate?: Coordinate | null;
  compact?: boolean;
  onOpenMap?: () => void;
}) {
  const hazard = HAZARD_STYLE[report.hazard];
  return (
    <View style={styles.card}>
      {report.photoUri && !compact && (
        <Image
          source={{ uri: report.photoUri }}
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
            ? ' · Tersimpan lokal · belum tersinkron'
            : ' · Simulasi'}
        </Text>
        {!compact && (
          <>
            <Text style={ui.hint}>
              {report.coordinate.latitude.toFixed(5)},{' '}
              {report.coordinate.longitude.toFixed(5)}
            </Text>
            {report.source === 'warga' && (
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
              </View>
            )}
          </>
        )}
      </View>
    </View>
  );
}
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
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  actionItem: { flex: 1, minWidth: 140 },
});
