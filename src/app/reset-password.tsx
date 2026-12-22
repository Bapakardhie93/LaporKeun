import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Notice } from '@/components/Ui';
import { colors, ui } from '@/constants/theme';
import { useAuth } from '@/hooks/useAuth';

export default function ResetPasswordScreen() {
  const { session, updatePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    },
    [],
  );

  const submit = async () => {
    setError(null);
    setMessage(null);
    if (!session) {
      setError('Tautan reset belum siap atau sudah kedaluwarsa. Minta tautan baru.');
      return;
    }
    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    if (password !== confirmation) {
      setError('Konfirmasi password belum sama.');
      return;
    }
    setBusy(true);
    try {
      await updatePassword(password);
      setMessage('Password berhasil diperbarui. Anda akan diarahkan ke dashboard.');
      redirectTimer.current = setTimeout(() => router.replace('/'), 700);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Password belum dapat diperbarui. Minta tautan reset baru.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={ui.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[ui.container, styles.container]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandMark}>
            <Text style={styles.brandSymbol}>⌖</Text>
          </View>
          <Text style={ui.eyebrow}>KEAMANAN AKUN</Text>
          <Text style={ui.title}>Buat password baru</Text>
          <Text style={ui.subtitle}>
            Gunakan password baru untuk melanjutkan kontribusi Anda di LaporKeun.
          </Text>
          {error && <Notice error>{error}</Notice>}
          {message && <Notice>{message}</Notice>}
          {!session && !message && (
            <Notice>
              Menunggu tautan reset dari email. Jika Anda membuka halaman ini
              langsung, minta tautan reset baru dari halaman masuk.
            </Notice>
          )}
          <View style={styles.form}>
            <View>
              <Text style={ui.label}>Password baru</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Minimal 6 karakter"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                style={ui.input}
              />
            </View>
            <View>
              <Text style={ui.label}>Konfirmasi password</Text>
              <TextInput
                value={confirmation}
                onChangeText={setConfirmation}
                placeholder="Ulangi password baru"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                style={ui.input}
              />
            </View>
            <Button
              title="Simpan password"
              onPress={() => void submit()}
              loading={busy}
              disabled={!session}
            />
            <Button
              title="Kembali ke masuk"
              variant="secondary"
              onPress={() => router.replace('/login')}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { paddingTop: 42, paddingBottom: 42 },
  brandMark: {
    width: 58,
    height: 58,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dark,
    marginBottom: 22,
  },
  brandSymbol: { color: colors.lime, fontSize: 32 },
  form: { gap: 17, marginTop: 26 },
});
