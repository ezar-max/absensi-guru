import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { LockKeyhole, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { Typography } from '../../src/constants/theme';
import { getErrorMessage } from '../../src/services/api';

export default function ChangePasswordScreen() {
  const { changePassword } = useAuth();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (password.length < 8) {
      setErrorMessage('Kata sandi harus terdiri dari minimal 8 karakter.');
      return;
    }
    if (password !== confirmation) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setLoading(true);
    setErrorMessage(null);
    try {
      await changePassword(password);
      router.replace('/(auth)/biometric-setup');
    } catch (error: unknown) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView
        contentContainerStyle={styles.keyboard}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
            <ShieldCheck size={32} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>Amankan akun Anda</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Untuk melanjutkan, buat kata sandi baru. Gunakan minimal 8 karakter.
          </Text>

          <View style={styles.form}>
            <View
              style={[
                styles.inputContainer,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <LockKeyhole size={19} color={colors.textMuted} />
              <TextInput
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  setErrorMessage(null);
                }}
                placeholder="Kata sandi baru"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                style={[styles.input, { color: colors.text }]}
              />
            </View>
            <View
              style={[
                styles.inputContainer,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <LockKeyhole size={19} color={colors.textMuted} />
              <TextInput
                value={confirmation}
                onChangeText={(value) => {
                  setConfirmation(value);
                  setErrorMessage(null);
                }}
                placeholder="Ulangi kata sandi baru"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                style={[styles.input, { color: colors.text }]}
              />
            </View>

            {errorMessage && <Text style={[styles.error, { color: colors.dangerText }]}>{errorMessage}</Text>}

            <TouchableOpacity
              onPress={submit}
              disabled={loading}
              activeOpacity={0.85}
              style={[styles.button, { backgroundColor: colors.primarySolid }, loading && styles.buttonDisabled]}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.buttonText}>Simpan kata sandi</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  keyboard: { flexGrow: 1, justifyContent: 'center' },
  content: { paddingHorizontal: 28, paddingVertical: 36 },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 24,
    lineHeight: 32,
  },
  subtitle: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 10,
  },
  form: { gap: 14, marginTop: 30 },
  inputContainer: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderRadius: 14,
  },
  input: {
    flex: 1,
    fontFamily: Typography.fontFamily.regular,
    fontSize: 15,
    paddingVertical: 14,
  },
  error: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
  },
  button: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    marginTop: 4,
    shadowColor: '#0056b3',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 3,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonText: {
    color: '#fff',
    fontFamily: Typography.fontFamily.bold,
    fontSize: 16,
  },
});
