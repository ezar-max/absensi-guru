import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import Constants, { AppOwnership, ExecutionEnvironment } from 'expo-constants';
import { api } from './api';

const DEVICE_TOKEN_KEY = 'absensi_fcm_device_token';

export async function registerPushDevice(): Promise<void> {
  try {
    if (Platform.OS !== 'android') return;

    // Deteksi apakah sedang berjalan di Expo Go atau mode development Expo Go
    const isExpoGo =
      __DEV__ ||
      Boolean(Constants.expoGoConfig) ||
      Constants.appOwnership === AppOwnership.Expo ||
      Constants.appOwnership === 'expo' ||
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
      Constants.executionEnvironment === ('storeClient' as ExecutionEnvironment);

    if (isExpoGo) {
      // Remote push notification FCM tidak didukung di Expo Go Android (hanya di standalone APK / dev build)
      return;
    }

    try {
      await Notifications.setNotificationChannelAsync('reminders', {
        name: 'Pengingat',
        importance: Notifications.AndroidImportance.HIGH,
        enableVibrate: false,
      });
    } catch {
      // Notification channel setup opsional
    }

    const permissions = await Notifications.getPermissionsAsync();
    const status = permissions.granted
      ? permissions.status
      : (await Notifications.requestPermissionsAsync()).status;

    if (status !== 'granted') return;

    const deviceToken = await Notifications.getDevicePushTokenAsync();
    if (deviceToken.type !== 'android' || !deviceToken.data) {
      return;
    }

    const previousToken = await SecureStore.getItemAsync(DEVICE_TOKEN_KEY);
    await api.post('/notifications/device-token', {
      token: deviceToken.data,
      platform: 'android',
    });
    if (previousToken && previousToken !== deviceToken.data) {
      await api.delete('/notifications/device-token', { data: { token: previousToken } });
    }
    await SecureStore.setItemAsync(DEVICE_TOKEN_KEY, deviceToken.data);
  } catch (error) {
    console.warn('Pendaftaran push notification dilewati:', error);
  }
}

export async function unregisterPushDevice(): Promise<void> {
  try {
    if (Platform.OS !== 'android') return;

    const token = await SecureStore.getItemAsync(DEVICE_TOKEN_KEY);
    if (!token) return;

    await api.delete('/notifications/device-token', { data: { token } });
    await SecureStore.deleteItemAsync(DEVICE_TOKEN_KEY);
  } catch (error) {
    console.warn('Penghapusan token push notification dilewati:', error);
  }
}
