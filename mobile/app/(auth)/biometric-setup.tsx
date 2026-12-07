import React, { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Fingerprint, ScanFace, ShieldCheck } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { Typography } from '../../src/constants/theme';
import {
  authenticateWithBiometrics,
  getBiometricAvailability,
} from '../../src/services/biometrics';

export default function BiometricSetupScreen() {
  const { completePasswordSetup, setAppLockEnabled } = useAuth();
  const { colors, isDark } = useTheme();
  const router = useRouter();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [availability, setAvailability] = useState({ hasHardware: false, isEnrolled: false });
  const [checking, setChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshAvailability = useCallback(async () => {
    setChecking(true);
    setErrorMessage(null);
    try {
      setAvailability(await getBiometricAvailability());
    } catch (error: unknown) {
      setAvailability({ hasHardware: false, isEnrolled: false });
      setErrorMessage(error instanceof Error ? error.message : 'Biometrik tidak dapat diperiksa.');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    void refreshAvailability();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshAvailability();
    });

    return () => subscription.remove();
  }, [refreshAvailability]);

  const available = availability.hasHardware && availability.isEnrolled;

  const finish = async () => {
    await completePasswordSetup();
    router.replace(returnTo === 'profile' ? '/(tabs)/profile' : '/(tabs)');
  };

  const enable = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const currentAvailability = await getBiometricAvailability();
      setAvailability(currentAvailability);
      if (!currentAvailability.hasHardware || !currentAvailability.isEnrolled) {
        setErrorMessage('Biometrik belum tersedia di perangkat ini. Anda dapat melanjutkan tanpa kunci biometrik.');
        return;
      }

      const authenticated = await authenticateWithBiometrics('Verifikasi untuk mengaktifkan kunci aplikasi');
      if (!authenticated) {
        setErrorMessage('Verifikasi biometrik dibatalkan atau gagal.');
        return;
      }

      await setAppLockEnabled(true);
      await finish();
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Biometrik tidak dapat diaktifkan.');
    } finally {
      setLoading(false);
    }
  };

  const skip = async () => {
    setLoading(true);
    try {
      await setAppLockEnabled(false);
      await finish();
    } catch (error: unknown) {
      setErrorMessage(error instanceof Error ? error.message : 'Pengaturan biometrik gagal disimpan.');
    } finally {
      setLoading(false);
    }
  };

  const BiometricIcon = Platform.OS === 'ios' ? ScanFace : Fingerprint;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={styles.content}>
        <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
          <BiometricIcon size={34} color={colors.primary} />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>Aktifkan kunci aplikasi?</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          {Platform.OS === 'ios' ? 'Face ID atau Touch ID' : 'Sidik jari atau pengenalan wajah'} akan diminta setiap kali Anda kembali ke aplikasi.
          Biometrik hanya mengunci aplikasi, bukan menggantikan kata sandi login. Fitur ini opsional.
        </Text>

        {!checking && !available && (
          <View style={[styles.notice, { backgroundColor: colors.surfaceSubtle, borderColor: colors.border, borderWidth: 1 }]}>
            <ShieldCheck size={20} color={colors.textMuted} />
            <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
              {!availability.hasHardware
                ? 'Perangkat ini tidak mendukung biometrik. Anda tetap dapat masuk dengan kata sandi.'
                : 'Belum ada biometrik yang terdaftar di perangkat ini. Anda tetap dapat melanjutkan tanpa kunci biometrik.'}
            </Text>
          </View>
        )}

        {!checking && availability.hasHardware && !availability.isEnrolled && (
          <TouchableOpacity
            onPress={refreshAvailability}
            disabled={loading}
            activeOpacity={0.85}
            style={styles.checkButton}
          >
            <Text style={[styles.checkText, { color: colors.primary }]}>Periksa kembali biometrik</Text>
          </TouchableOpacity>
        )}

        {!checking && available && (
          <View style={[styles.notice, { backgroundColor: colors.successSoft, borderColor: isDark ? 'rgba(52, 211, 153, 0.3)' : '#bbf7d0', borderWidth: 1 }]}>
            <ShieldCheck size={20} color={colors.success} />
            <Text style={[styles.noticeText, { color: colors.textSecondary }]}>
              Biometrik siap digunakan untuk mengunci aplikasi setiap kali Anda kembali dari aplikasi lain.
            </Text>
          </View>
        )}

        {errorMessage && <Text style={[styles.error, { color: colors.dangerText }]}>{errorMessage}</Text>}

        {checking ? (
          <ActivityIndicator color={colors.primary} style={styles.loading} />
        ) : (
          <>
            {available && (
              <TouchableOpacity
                onPress={enable}
                disabled={loading}
                activeOpacity={0.85}
                style={[styles.button, { backgroundColor: colors.primarySolid }, loading && styles.buttonDisabled]}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.buttonText}>Aktifkan kunci aplikasi</Text>
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={skip}
              disabled={loading}
              activeOpacity={0.85}
              style={styles.skipButton}
            >
              <Text style={[styles.skipText, { color: colors.textSecondary }]}>Lewati untuk sekarang</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f3f8ff' },
  content: { flex: 1, justifyContent: 'center', paddingHorizontal: 28, paddingVertical: 36 },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 24,
    backgroundColor: '#dceeff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    color: '#0f172a',
    fontFamily: Typography.fontFamily.bold,
    fontSize: 24,
    lineHeight: 32,
  },
  subtitle: {
    color: '#64748b',
    fontFamily: Typography.fontFamily.regular,
    fontSize: 15,
    lineHeight: 23,
    marginTop: 10,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#f1f5f9',
    padding: 14,
    borderRadius: 12,
    marginTop: 24,
  },
  noticeText: {
    flex: 1,
    color: '#475569',
    fontFamily: Typography.fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
  },
  checkButton: { alignItems: 'center', paddingVertical: 12, marginTop: 8 },
  checkText: {
    color: '#0056b3',
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 14,
  },
  error: {
    color: '#dc2626',
    fontFamily: Typography.fontFamily.medium,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 18,
  },
  loading: { marginTop: 30 },
  button: {
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0056b3',
    borderRadius: 16,
    marginTop: 28,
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
  skipButton: { alignItems: 'center', paddingVertical: 18, marginTop: 6 },
  skipText: {
    color: '#475569',
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 15,
  },
});
