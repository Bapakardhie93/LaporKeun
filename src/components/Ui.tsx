import { memo, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, ui } from '@/constants/theme';

export const Button = memo(function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: disabled || loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === 'secondary'
          ? styles.secondary
          : variant === 'danger'
            ? styles.danger
            : styles.primary,
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading && (
        <ActivityIndicator
          size="small"
          color={variant === 'secondary' ? colors.green : '#FFFFFF'}
        />
      )}
      <Text
        style={[
          styles.buttonText,
          variant === 'secondary' && { color: colors.green },
        ]}
      >
        {title}
      </Text>
    </Pressable>
  );
});
export const Chip = memo(function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        selected && styles.chipActive,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, selected && { color: '#FFFFFF' }]}>
        {label}
      </Text>
    </Pressable>
  );
});
export function Notice({
  children,
  error = false,
  action,
  onAction,
}: {
  children: ReactNode;
  error?: boolean;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.notice, error && { backgroundColor: colors.redSoft }]}
    >
      <Text style={[styles.noticeText, error && { color: colors.red }]}>
        {children}
      </Text>
      {action && onAction && (
        <Button title={action} onPress={onAction} variant="secondary" />
      )}
    </View>
  );
}
export function EmptyState({
  title,
  description,
  action,
  onAction,
}: {
  title: string;
  description: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyMark}>
        <Text style={{ fontSize: 28, color: colors.green }}>⌕</Text>
      </View>
      <Text style={[ui.sectionTitle, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[ui.subtitle, { textAlign: 'center' }]}>{description}</Text>
      {action && onAction && <Button title={action} onPress={onAction} />}
    </View>
  );
}
export function ScreenSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View accessibilityLabel="Memuat konten" style={styles.skeletonList}>
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} style={styles.skeletonCard}>
          <View style={styles.skeletonLineShort} />
          <View style={styles.skeletonLine} />
          <View style={styles.skeletonLineLong} />
        </View>
      ))}
    </View>
  );
}
export function SearchField({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.search}>
      <Text
        style={{ fontSize: 25, color: colors.green }}
        importantForAccessibility="no"
      >
        ⌕
      </Text>
      <TextInput
        accessibilityLabel="Cari laporan"
        value={value}
        onChangeText={onChangeText}
        placeholder="Cari laporan atau kondisi…"
        placeholderTextColor={colors.muted}
        style={styles.searchInput}
        returnKeyType="search"
      />
      {!!value && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hapus pencarian"
          onPress={() => onChangeText('')}
          style={styles.clear}
        >
          <Text style={{ color: colors.muted, fontSize: 22 }}>×</Text>
        </Pressable>
      )}
    </View>
  );
}
export function ConfirmDialog({
  visible,
  title,
  description,
  busy,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  description: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onCancel();
      }}
    >
      <View style={styles.scrim}>
        <View accessibilityViewIsModal style={styles.dialog}>
          <Text style={ui.sectionTitle}>{title}</Text>
          <Text style={ui.subtitle}>{description}</Text>
          <Button
            title="Ya, hapus"
            variant="danger"
            onPress={onConfirm}
            loading={busy}
          />
          <Button
            title="Batal"
            variant="secondary"
            onPress={onCancel}
            disabled={busy}
          />
        </View>
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  primary: { backgroundColor: colors.green },
  secondary: { backgroundColor: colors.mint },
  danger: { backgroundColor: colors.red },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.75 },
  chip: {
    minHeight: 44,
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: '#FFFFFF',
  },
  chipActive: { backgroundColor: colors.green, borderColor: colors.green },
  chipText: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  notice: {
    backgroundColor: colors.mint,
    padding: 14,
    borderRadius: 14,
    gap: 10,
  },
  noticeText: { color: colors.green, fontSize: 13, lineHeight: 20 },
  empty: {
    padding: 26,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  emptyMark: {
    width: 56,
    height: 56,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
  },
  search: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 15,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 14,
    fontSize: 14,
    color: colors.ink,
  },
  clear: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(12,35,25,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    gap: 14,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
  },
  skeletonList: { gap: 12, paddingTop: 8 },
  skeletonCard: {
    gap: 10,
    padding: 18,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.line,
  },
  skeletonLineShort: {
    width: '32%',
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.mint,
  },
  skeletonLine: {
    width: '74%',
    height: 16,
    borderRadius: 7,
    backgroundColor: colors.mint,
  },
  skeletonLineLong: {
    width: '92%',
    height: 11,
    borderRadius: 6,
    backgroundColor: colors.mint,
  },
});
