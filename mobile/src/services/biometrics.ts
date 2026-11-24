import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

const APP_LOCK_ENABLED_KEY = 'absensi_app_lock_enabled';
const LEGACY_BIOMETRIC_KEYS = [
  'absensi_biometric_enabled',
  'absensi_biometric_username',
  'absensi_biometric_password',
];

function removeLegacyBiometricCredentials(): void {
  void Promise.all(LEGACY_BIOMETRIC_KEYS.map((key) => SecureStore.deleteItemAsync(key)))
    .catch((error: unknown) => {
      console.warn('Gagal menghapus kredensial login biometrik lama:', error);
    });
}

export interface BiometricAvailability {
  hasHardware: boolean;
  isEnrolled: boolean;
}

export async function getBiometricAvailability(): Promise<BiometricAvailability> {
  const [hasHardware, isEnrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);

  return { hasHardware, isEnrolled };
}

export async function getAppLockEnabled(): Promise<boolean> {
  const enabled = await SecureStore.getItemAsync(APP_LOCK_ENABLED_KEY);
  removeLegacyBiometricCredentials();
  return enabled === 'true';
}

export async function setAppLockEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(APP_LOCK_ENABLED_KEY, String(enabled));
  removeLegacyBiometricCredentials();
}

export async function authenticateWithBiometrics(
  promptMessage = 'Verifikasi biometrik untuk membuka aplikasi'
): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    cancelLabel: 'Batal',
  });

  return result.success;
}
