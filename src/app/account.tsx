import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBottomNav } from '@/components/AppBottomNav';
import { Button, Notice } from '@/components/Ui';
import { colors, ui } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';

export default function AccountScreen() {
  const { user, updateProfile, signOut } = useAuth();
  const [fullName, setFullName] = useState(
    String(user?.user_metadata.full_name ?? ''),
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const saveProfile = async () => {
    setBusy(true);
    setMessage(null);
    setError(null);
    try {
      await updateProfile(fullName);
      setMessage('Profil berhasil diperbarui.');
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Profil belum dapat diperbarui.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    setError(null);
    try {
      await signOut();
    } catch (signOutError) {
      setError(
        signOutError instanceof Error
          ? signOutError.message
          : 'Belum dapat keluar dari akun.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={ui.screen} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={ui.container}>
        <View>
          <Text style={ui.eyebrow}>AKUN ANDA</Text>
          <Text style={[ui.title, { marginTop: 6 }]}>Profil pelapor</Text>
          <Text style={ui.subtitle}>
            Kelola identitas yang digunakan saat Anda membuat laporan.
          </Text>
        </View>
        <View style={styles.identityCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {(fullName || user?.email || 'W').slice(0, 1).toUpperCase()}
            </Text>
          </View>
          <View style={styles.identityCopy}>
            <Text style={styles.identityName}>
              {fullName || 'Pelapor LaporKeun'}
            </Text>
            <Text style={ui.hint}>{user?.email}</Text>
          </View>
        </View>
        {error && <Notice error>{error}</Notice>}
        {message && <Notice>{message}</Notice>}
        <View style={ui.card}>
          <Text style={ui.sectionTitle}>Data akun</Text>
          <View>
            <Text style={ui.label}>Nama lengkap</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Nama lengkap"
              placeholderTextColor={colors.muted}
              autoCapitalize="words"
              style={ui.input}
            />
          </View>
          <Text style={ui.hint}>
            Nama akun diatur saat pendaftaran dan tersimpan sebagai metadata
            profil Supabase.
          </Text>
          <Button
            title="Simpan profil"
            onPress={() => void saveProfile()}
            loading={busy}
          />
        </View>
        <View style={styles.sessionCard}>
          <Text style={ui.sectionTitle}>Sesi saat ini</Text>
          <Text style={ui.hint}>
            Sesi disimpan aman di perangkat dan akan dipulihkan saat aplikasi
            dibuka kembali.
          </Text>
          <Button
            title="Keluar dari akun"
            variant="danger"
            onPress={() => void handleSignOut()}
            loading={busy}
          />
        </View>
      </ScrollView>
      <AppBottomNav active="account" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.dark,
    borderRadius: 22,
    padding: 20,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.lime,
  },
  avatarText: { color: colors.dark, fontSize: 24, fontWeight: '800' },
  identityCopy: { flex: 1, gap: 4 },
  identityName: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  sessionCard: {
    gap: 14,
    padding: 18,
    borderRadius: 22,
    backgroundColor: colors.mint,
  },
});
