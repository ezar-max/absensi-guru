import { Platform, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import Constants, { AppOwnership, ExecutionEnvironment } from 'expo-constants';
import { api } from './api';

export const DEVICE_TOKEN_KEY = 'absensi_fcm_device_token';

export async function isExpoGoClient(): Promise<boolean> {
  return (
    Constants.appOwnership === AppOwnership.Expo ||
    Constants.appOwnership === 'expo' ||
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
    Constants.executionEnvironment === ('storeClient' as ExecutionEnvironment)
  );
}

export async function registerPushDevice(options?: { showFeedback?: boolean }): Promise<{ success: boolean; token?: string; message?: string }> {
  try {
    if (Platform.OS !== 'android') {
      return { success: false, message: 'Push notification hanya didukung di Android.' };
    }

    const isExpoGo = await isExpoGoClient();
    if (isExpoGo) {
      const msg = 'Push notifications remote (FCM) tidak didukung di aplikasi Expo Go Android. Gunakan standalone APK hasil build.';
      if (options?.showFeedback) {
        Alert.alert('Info Expo Go', msg);
      }
      return { success: false, message: msg };
    }

    // 1. Buat Android Notification Channels dengan prioritas MAX
    try {
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Pengingat Penilaian',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2F5BEA',
        enableVibrate: true,
        showBadge: true,
      });

      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#2F5BEA',
        enableVibrate: true,
        showBadge: true,
      });
    } catch (channelErr) {
      console.warn('Gagal menyiapkan notification channel:', channelErr);
    }

    // 2. Periksa dan minta izin notifikasi (Wajib di Android 13+)
    const permissions = await Notifications.getPermissionsAsync();
    let status = permissions.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }

    if (status !== 'granted') {
      const msg = 'Izin notifikasi tidak aktif. Silakan buka Pengaturan HP -> Aplikasi -> Absensi Guru -> Izinkan Notifikasi.';
      if (options?.showFeedback) {
        Alert.alert('Izin Ditolak', msg);
      }
      return { success: false, message: msg };
    }

    // 3. Ambil native FCM device token
    let deviceToken;
    try {
      deviceToken = await Notifications.getDevicePushTokenAsync();
    } catch (tokenErr: any) {
      const msg = 'Gagal mengambil token FCM dari Google Play Services: ' + (tokenErr?.message || String(tokenErr));
      console.warn(msg);
      if (options?.showFeedback) {
        Alert.alert('FCM Error', msg);
      }
      return { success: false, message: msg };
    }

    if (!deviceToken || !deviceToken.data) {
      const msg = 'Token FCM kosong dari perangkat.';
      if (options?.showFeedback) {
        Alert.alert('Token Kosong', msg);
      }
      return { success: false, message: msg };
    }

    // 4. Kirim token ke backend Laravel
    const previousToken = await SecureStore.getItemAsync(DEVICE_TOKEN_KEY);
    await api.post('/notifications/device-token', {
      token: deviceToken.data,
      platform: 'android',
    });

    if (previousToken && previousToken !== deviceToken.data) {
      await api.delete('/notifications/device-token', { data: { token: previousToken } }).catch(() => {});
    }

    await SecureStore.setItemAsync(DEVICE_TOKEN_KEY, deviceToken.data);

    if (options?.showFeedback) {
      Alert.alert(
        'Perangkat Terdaftar! 🎉',
        `Notifikasi FCM aktif. HP Anda sudah terdaftar di server dan siap menerima pengingat pengisian jam pelajaran.`
      );
    }

    return { success: true, token: deviceToken.data, message: 'Berhasil mendaftarkan perangkat ke server.' };
  } catch (error: any) {
    const errorMsg = error?.response?.data?.message || error?.message || 'Terjadi kesalahan tidak terduga.';
    console.warn('Pendaftaran push notification gagal:', errorMsg);
    if (options?.showFeedback) {
      Alert.alert('Pendaftaran Gagal', `Gagal mengirim token ke server: ${errorMsg}`);
    }
    return { success: false, message: errorMsg };
  }
}

export async function unregisterPushDevice(): Promise<void> {
  try {
    if (Platform.OS !== 'android') return;

    const token = await SecureStore.getItemAsync(DEVICE_TOKEN_KEY);
    if (!token) return;

    await api.delete('/notifications/device-token', { data: { token } }).catch(() => {});
    await SecureStore.deleteItemAsync(DEVICE_TOKEN_KEY).catch(() => {});
  } catch (error) {
    console.warn('Penghapusan token push notification dilewati:', error);
  }
}
