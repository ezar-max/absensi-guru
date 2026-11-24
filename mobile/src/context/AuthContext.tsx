import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { api, setUnauthorizedCallback, setPasswordChangeRequiredCallback, TOKEN_KEY, USER_KEY, CLASSES_KEY } from '../services/api';
import { registerPushDevice, unregisterPushDevice } from '../services/pushNotifications';
import { getAppLockEnabled, setAppLockEnabled as saveAppLockEnabled } from '../services/biometrics';

export interface User {
  id: number;
  name: string;
  nis?: string;
  email?: string;
  role: string;
  must_change_password: boolean;
}

export interface SchoolClass {
  id: number;
  name: string;
}

interface AuthContextType {
  user: User | null;
  classes: SchoolClass[];
  token: string | null;
  isLoading: boolean;
  passwordSetupPending: boolean;
  appLockEnabled: boolean;
  login: (email: string, password: string, device?: string) => Promise<void>;
  changePassword: (password: string) => Promise<void>;
  completePasswordSetup: () => Promise<void>;
  setAppLockEnabled: (enabled: boolean) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  classes: [],
  token: null,
  isLoading: true,
  passwordSetupPending: false,
  appLockEnabled: false,
  login: async () => {},
  changePassword: async () => {},
  completePasswordSetup: async () => {},
  setAppLockEnabled: async () => {},
  logout: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [passwordSetupPending, setPasswordSetupPending] = useState(false);
  const [appLockEnabled, setAppLockEnabledState] = useState(false);
  const logoutInProgress = useRef(false);

  const setAppLockEnabled = async (enabled: boolean) => {
    await saveAppLockEnabled(enabled);
    setAppLockEnabledState(enabled);
  };

  const logout = async () => {
    if (logoutInProgress.current) return;
    logoutInProgress.current = true;

    try {
      if (token) {
        try {
          await unregisterPushDevice();
        } catch (error) {
          console.warn('Gagal menghapus perangkat dari pengingat push:', error);
        }
        await api.post('/logout').catch((error) => {
          console.warn('Gagal mencabut sesi di server:', error);
        });
      }
    } finally {
      await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
      await SecureStore.deleteItemAsync(USER_KEY).catch(() => {});
      await SecureStore.deleteItemAsync(CLASSES_KEY).catch(() => {});
      setUser(null);
      setClasses([]);
      setToken(null);
      setPasswordSetupPending(false);
      logoutInProgress.current = false;
    }
  };

  useEffect(() => {
    setUnauthorizedCallback(logout);
    setPasswordChangeRequiredCallback(() => {
      if (!user || user.must_change_password) return;
      const updatedUser = { ...user, must_change_password: true };
      setUser(updatedUser);
      void SecureStore.setItemAsync(USER_KEY, JSON.stringify(updatedUser)).catch((error) => {
        console.warn('Gagal menyimpan status wajib ganti kata sandi:', error);
      });
    });
  }, [token, user]);

  useEffect(() => {
    if (!user || !token || user.must_change_password || passwordSetupPending) return;

    const registerDevice = () => {
      void registerPushDevice().catch((error) => {
        console.warn('Gagal mendaftarkan perangkat untuk pengingat push:', error);
      });
    };

    registerDevice();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') registerDevice();
    });

    return () => subscription.remove();
  }, [user?.id, token, user?.must_change_password, passwordSetupPending]);

  useEffect(() => {
    const loadStoredAuth = async () => {
      try {
        setAppLockEnabledState(await getAppLockEnabled());
        const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
        const storedUser = await SecureStore.getItemAsync(USER_KEY);
        const storedClasses = await SecureStore.getItemAsync(CLASSES_KEY);

        if (storedToken && storedUser) {
          const parsedUser = JSON.parse(storedUser) as User;
          const normalizedUser: User = {
            ...parsedUser,
            must_change_password: parsedUser.must_change_password ?? true,
          };

          setToken(storedToken);
          setUser(normalizedUser);
          await SecureStore.setItemAsync(USER_KEY, JSON.stringify(normalizedUser));
          if (storedClasses) {
            setClasses(JSON.parse(storedClasses));
          }
        }
      } catch (e) {
        console.warn('Gagal membaca sesi pengguna:', e);
      } finally {
        setIsLoading(false);
      }
    };

    loadStoredAuth();
  }, []);

  const login = async (email: string, password: string, device?: string) => {
    const response = await api.post('/login', { email, password, device });
    const { token: receivedToken, user: receivedUser, classes: receivedClasses } = response.data;

    await SecureStore.setItemAsync(TOKEN_KEY, receivedToken);
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(receivedUser));
    await SecureStore.setItemAsync(CLASSES_KEY, JSON.stringify(receivedClasses || []));

    setToken(receivedToken);
    setUser(receivedUser);
    setClasses(receivedClasses || []);
  };

  const changePassword = async (password: string) => {
    if (!user) throw new Error('Sesi pengguna tidak ditemukan.');

    await api.post('/change-password', {
      new_password: password,
      new_password_confirmation: password,
    });

    await setAppLockEnabled(false);
    const updatedUser = { ...user, must_change_password: false };
    await SecureStore.setItemAsync(USER_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
    setPasswordSetupPending(true);
  };

  const completePasswordSetup = async () => {
    setPasswordSetupPending(false);
  };

  return (
    <AuthContext.Provider value={{
      user,
      classes,
      token,
      isLoading,
      passwordSetupPending,
      appLockEnabled,
      login,
      changePassword,
      completePasswordSetup,
      setAppLockEnabled,
      logout,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

