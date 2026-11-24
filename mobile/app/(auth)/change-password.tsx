import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LockKeyhole, ShieldCheck } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { getErrorMessage } from '../../src/services/api';

export default function ChangePasswordScreen() {
  const { changePassword } = useAuth();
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
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={styles.keyboard}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={styles.iconCircle}>
            <ShieldCheck size={32} color="#0056b3" />
          </View>
          <Text style={styles.title}>Amankan akun Anda</Text>
          <Text style={styles.subtitle}>
            Untuk melanjutkan, buat kata sandi baru. Gunakan minimal 8 karakter.
          </Text>

          <View style={styles.form}>
            <View style={styles.inputContainer}>
              <LockKeyhole size={19} color="#64748b" />
              <TextInput
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  setErrorMessage(null);
                }}
                placeholder="Kata sandi baru"
                placeholderTextColor="#94a3b8"
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                style={styles.input}
              />
            </View>
            <View style={styles.inputContainer}>
              <LockKeyhole size={19} color="#64748b" />
              <TextInput
                value={confirmation}
                onChangeText={(value) => {
                  setConfirmation(value);
                  setErrorMessage(null);
                }}
                placeholder="Ulangi kata sandi baru"
                placeholderTextColor="#94a3b8"
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
                style={styles.input}
              />
            </View>

            {errorMessage && <Text style={styles.error}>{errorMessage}</Text>}

            <TouchableOpacity
              onPress={submit}
              disabled={loading}
              activeOpacity={0.85}
              style={[styles.button, loading && styles.buttonDisabled]}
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
  safeArea: { flex: 1, backgroundColor: '#f3f8ff' },
  keyboard: { flexGrow: 1, justifyContent: 'center' },
  content: { paddingHorizontal: 28, paddingVertical: 36 },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: '#dceeff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: { color: '#0f172a', fontSize: 26, fontWeight: '700' },
  subtitle: { color: '#64748b', fontSize: 15, lineHeight: 23, marginTop: 10 },
  form: { gap: 14, marginTop: 30 },
  inputContainer: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
  },
  input: { flex: 1, color: '#0f172a', fontSize: 15, paddingVertical: 14 },
  error: { color: '#dc2626', fontSize: 14, lineHeight: 20 },
  button: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0056b3',
    borderRadius: 16,
    marginTop: 4,
    shadowColor: '#0056b3',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 3,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
