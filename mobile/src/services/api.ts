import axios from 'axios';
import * as SecureStore from 'expo-secure-store';

const DEFAULT_API_URL = 'http://192.168.1.111:8000/api';

const isStaleOrPlaceholderUrl = (url: string) =>
  url.includes('10.38.129.109')
  || url.includes('172.16.21.111')
  || url.includes('192.168.18.106')
  || url.includes('192.168.1.8')
  || url.includes('192.168.1.13')
  || url.includes('192.168.1.15')
  || url.includes('abc123xyz.ngrok-free.app');

let initialUrl = process.env.EXPO_PUBLIC_API_URL?.trim() || DEFAULT_API_URL;
// Otomatis arahkan ke IP/URL aktif jika env masih berisi placeholder atau IP lama
if (isStaleOrPlaceholderUrl(initialUrl) || initialUrl.includes('10.0.2.2')) {
  initialUrl = DEFAULT_API_URL;
}

export const API_BASE_URL = initialUrl;
export const SERVER_URL_KEY = 'absensi_server_url';

export const TOKEN_KEY = 'absensi_auth_token';
export const USER_KEY = 'absensi_auth_user';
export const CLASSES_KEY = 'absensi_auth_classes';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

api.interceptors.request.use(async (config) => {
  try {
    const customUrl = await SecureStore.getItemAsync(SERVER_URL_KEY);
    if (customUrl && customUrl.trim().length > 0) {
      let serverUrl = customUrl.trim();
      // Auto-migrate stale IPs ke API_BASE_URL (.env atau DEFAULT_API_URL) saat ini
      if (isStaleOrPlaceholderUrl(serverUrl) || (serverUrl.includes('10.0.2.2') && !__DEV__) || serverUrl.includes('localhost')) {
        serverUrl = API_BASE_URL;
        await SecureStore.setItemAsync(SERVER_URL_KEY, API_BASE_URL);
      }
      if (!/\/api\/?$/.test(serverUrl)) {
        serverUrl = serverUrl.replace(/\/+$/, '') + '/api';
      }
      config.baseURL = serverUrl;
    } else {
      config.baseURL = API_BASE_URL;
    }

    if (__DEV__) {
      console.log(`[API Request] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
    }

    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (error) {
    console.warn('Gagal mengambil konfigurasi auth/server:', error);
  }
  return config;
});

// Listener untuk 401 Unauthorized
let unauthorizedCallback: (() => void) | null = null;
let passwordChangeRequiredCallback: (() => void) | null = null;

export const setUnauthorizedCallback = (callback: () => void) => {
  unauthorizedCallback = callback;
};

export const setPasswordChangeRequiredCallback = (callback: () => void) => {
  passwordChangeRequiredCallback = callback;
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      if (unauthorizedCallback) {
        unauthorizedCallback();
      }
    }
    if (error.response?.status === 403 && error.response.data?.must_change_password === true) {
      if (passwordChangeRequiredCallback) {
        passwordChangeRequiredCallback();
      }
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error: any): string => {
  if (!error.response) {
    const target = error.config?.baseURL || API_BASE_URL;
    return `Gagal terhubung ke server (${target}). Pastikan HP & Laptop di Wi-Fi yang sama.`;
  }

  const data = error.response.data;

  // Cek apakah ada format errors.message[0]
  if (data?.errors?.message && Array.isArray(data.errors.message) && data.errors.message.length > 0) {
    return data.errors.message[0];
  }

  if (data?.message) {
    return data.message;
  }

  return 'Terjadi kesalahan pada sistem. Silakan coba beberapa saat lagi.';
};

export const isPasswordChangeRequiredError = (error: unknown): boolean => (
  axios.isAxiosError<{ must_change_password?: boolean }>(error)
  && error.response?.status === 403
  && error.response.data?.must_change_password === true
);

