import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/constants/theme';

const ITEMS = [
  { key: 'map', href: '/' as const, icon: '⌖', label: 'Jelajahi' },
  { key: 'report', href: '/report' as const, icon: '+', label: 'Laporkan' },
  {
    key: 'mine',
    href: '/my-reports' as const,
    icon: '≡',
    label: 'Laporan saya',
  },
  {
    key: 'account',
    href: '/account' as const,
    icon: '◉',
    label: 'Akun',
  },
];
export const AppBottomNav = memo(function AppBottomNav({
  active,
}: {
  active: 'map' | 'report' | 'mine' | 'account';
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.shell, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      <View style={styles.nav}>
        {ITEMS.map((item) => (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: active === item.key }}
            accessibilityLabel={item.label}
            onPress={() => {
              if (active !== item.key) router.navigate(item.href);
            }}
            style={styles.item}
          >
            <View style={[styles.icon, active === item.key && styles.active]}>
              <Text
                style={[
                  styles.symbol,
                  active === item.key && { color: colors.green },
                ]}
              >
                {item.icon}
              </Text>
            </View>
            <Text
              style={[
                styles.label,
                active === item.key && {
                  color: colors.green,
                  fontWeight: '800',
                },
              ]}
            >
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
});
const styles = StyleSheet.create({
  shell: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 8,
  },
  nav: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 12,
  },
  item: {
    flex: 1,
    minHeight: 56,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  icon: {
    width: 58,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  active: { backgroundColor: colors.mint },
  symbol: { fontSize: 26, lineHeight: 28, color: colors.muted },
  label: { color: colors.muted, fontSize: 11, fontWeight: '600' },
});
