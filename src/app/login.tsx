import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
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

export default function LoginScreen() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setMessage(null);
    const normalizedEmail = email.trim();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    if (mode === 'signup' && fullName.trim().length < 2) {
      setError('Nama minimal 2 karakter.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'login') {
        await signIn(normalizedEmail, password);
      } else {
        const result = await signUp(normalizedEmail, password, fullName);
        if (result.needsEmailConfirmation) {
          setMessage(
            'Akun dibuat. Cek inbox email untuk konfirmasi sebelum masuk.',
          );
          setMode('login');
          setPassword('');
        }
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Belum dapat memproses akun. Coba lagi.',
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
          <Text style={ui.eyebrow}>LAPORKEUN</Text>
          <Text style={ui.title}>
            {mode === 'login' ? 'Masuk ke akun Anda' : 'Buat akun warga'}
          </Text>
          <Text style={ui.subtitle}>
            Simpan identitas pelapor dan lanjutkan kontribusi Anda untuk
            lingkungan.
          </Text>

          {error && <Notice error>{error}</Notice>}
          {message && <Notice>{message}</Notice>}

          <View style={styles.form}>
            {mode === 'signup' && (
              <View>
                <Text style={ui.label}>Nama lengkap</Text>
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Nama Anda"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="words"
                  style={ui.input}
                />
              </View>
            )}
            <View>
              <Text style={ui.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="nama@email.com"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="emailAddress"
                style={ui.input}
              />
            </View>
            <View>
              <Text style={ui.label}>Password</Text>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Minimal 6 karakter"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry
                textContentType="password"
                style={ui.input}
              />
            </View>
            <Button
              title={mode === 'login' ? 'Masuk' : 'Daftar akun'}
              onPress={() => void submit()}
              loading={busy}
            />
          </View>

          <View style={styles.switchRow}>
            <Text style={ui.hint}>
              {mode === 'login' ? 'Belum punya akun?' : 'Sudah punya akun?'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setError(null);
                setMessage(null);
                setMode((current) =>
                  current === 'login' ? 'signup' : 'login',
                );
              }}
            >
              <Text style={styles.switchText}>
                {mode === 'login' ? 'Daftar sekarang' : 'Masuk di sini'}
              </Text>
            </Pressable>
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
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    marginTop: 24,
  },
  switchText: { color: colors.green, fontSize: 13, fontWeight: '800' },
});
