import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, AppState, Platform, Text, TouchableOpacity, View } from 'react-native';
import { Fingerprint, ScanFace, ShieldCheck } from 'lucide-react-native';
import * as Notifications from 'expo-notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { authenticateWithBiometrics } from '../src/services/biometrics';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: true,
    },
  },
});

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function RootNavigation() {
  const {
    user,
    isLoading,
    passwordSetupPending,
    appLockEnabled,
    setAppLockEnabled,
    logout,
  } = useAuth();
  const segments = useSegments();
  const currentRoute = segments.join('/');
  const router = useRouter();
  const { isDark, colors } = useTheme();
  const redirectingTo = useRef<'/(auth)/login' | '/(auth)/change-password' | '/(tabs)' | null>(null);
  const initialAuthResolved = useRef(false);
  const unlockInProgress = useRef(false);
  const lastBiometricPromptCompletedAt = useRef(0);
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);
  const [loggingOutFromLock, setLoggingOutFromLock] = useState(false);
  const BiometricIcon = Platform.OS === 'ios' ? ScanFace : Fingerprint;
  const shouldLockApp = Boolean(
    user
      && appLockEnabled
      && !user.must_change_password
      && !passwordSetupPending
      && currentRoute !== '(auth)/biometric-setup'
  );
  const showAppLock = isAppLocked || (!isLoading && !initialAuthResolved.current && shouldLockApp);

  const requestAppUnlock = useCallback(() => {
    setLockError(null);
    setIsAppLocked(true);
  }, []);

  const verifyAppUnlock = useCallback(async () => {
    if (unlockInProgress.current || !shouldLockApp) return;

    unlockInProgress.current = true;
    setIsUnlocking(true);
    setLockError(null);
    try {
      const authenticated = await authenticateWithBiometrics('Verifikasi untuk membuka aplikasi');
      if (authenticated) {
        setIsAppLocked(false);
      } else {
        setLockError('Verifikasi dibatalkan atau gagal. Coba lagi untuk membuka aplikasi.');
      }
    } catch (error: unknown) {
      setLockError(error instanceof Error ? error.message : 'Aplikasi tidak dapat dibuka dengan biometrik.');
    } finally {
      unlockInProgress.current = false;
      lastBiometricPromptCompletedAt.current = Date.now();
      setIsUnlocking(false);
    }
  }, [shouldLockApp]);

  useEffect(() => {
    if (isLoading || initialAuthResolved.current) return;

    initialAuthResolved.current = true;
    if (shouldLockApp) requestAppUnlock();
  }, [isLoading, requestAppUnlock, shouldLockApp]);

  useEffect(() => {
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const resumed = previousState === 'background' && nextState === 'active';
      const leavingApp = previousState !== 'background' && nextState === 'background';
      previousState = nextState;

      const justCompletedBiometricPrompt = Date.now() - lastBiometricPromptCompletedAt.current < 3000;
      if (leavingApp && shouldLockApp && !unlockInProgress.current && !justCompletedBiometricPrompt) {
        setIsAppLocked(true);
      }

      if (resumed && shouldLockApp && !unlockInProgress.current && !justCompletedBiometricPrompt) {
        requestAppUnlock();
      }
    });

    return () => subscription.remove();
  }, [requestAppUnlock, shouldLockApp]);

  useEffect(() => {
    if (!shouldLockApp) {
      setIsAppLocked(false);
      setLockError(null);
    }
  }, [shouldLockApp]);

  const exitToPasswordLogin = async () => {
    setLoggingOutFromLock(true);
    try {
      await logout();
      await setAppLockEnabled(false);
    } catch (error: unknown) {
      setLockError(error instanceof Error ? error.message : 'Tidak dapat keluar ke halaman login.');
    } finally {
      setLoggingOutFromLock(false);
    }
  };

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = currentRoute.startsWith('(auth)');
    let destination: typeof redirectingTo.current = null;

    if (!user && currentRoute !== '(auth)/login') {
      destination = '/(auth)/login';
    } else if (
      user?.must_change_password
      && currentRoute !== '(auth)/change-password'
    ) {
      destination = '/(auth)/change-password';
    } else if (
      user
      && !user.must_change_password
      && (
        currentRoute === ''
        || currentRoute === 'index'
        || (inAuthGroup && currentRoute !== '(auth)/biometric-setup' && !passwordSetupPending)
      )
    ) {
      destination = '/(tabs)';
    }

    if (!destination) {
      redirectingTo.current = null;
      return;
    }

    if (redirectingTo.current === destination) return;
    redirectingTo.current = destination;
    router.replace(destination);
  }, [user, isLoading, currentRoute, passwordSetupPending, router]);

  useEffect(() => {
    const openRatingFromNotification = (response: Notifications.NotificationResponse) => {
      if (!user || isLoading) return;
      const url = response.notification.request.content.data?.url;
      if (url === '/(tabs)/rating') {
        router.push('/(tabs)/rating');
        void Notifications.clearLastNotificationResponse();
      }
    };

    const lastResponse = Notifications.getLastNotificationResponse();
    if (lastResponse) openRatingFromNotification(lastResponse);

    const subscription = Notifications.addNotificationResponseReceivedListener(openRatingFromNotification);
    return () => subscription.remove();
  }, [isLoading, router, user]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      {showAppLock && (
        <View
          accessibilityViewIsModal
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 10,
            elevation: 10,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 28,
            backgroundColor: isDark ? '#0f172a' : '#f8fafc',
          }}
        >
          <View style={{ marginBottom: 20 }}>
            <BiometricIcon size={42} color="#2563eb" />
          </View>
          <ShieldCheck size={24} color="#2563eb" />
          <Text style={{ marginTop: 12, color: isDark ? '#f8fafc' : '#0f172a', fontSize: 24, fontWeight: '700' }}>
            Aplikasi terkunci
          </Text>
          <Text style={{ marginTop: 8, color: isDark ? '#cbd5e1' : '#64748b', fontSize: 15, textAlign: 'center' }}>
            Verifikasi biometrik untuk melanjutkan menggunakan aplikasi.
          </Text>
          {lockError && (
            <Text style={{ marginTop: 16, color: '#dc2626', fontSize: 14, textAlign: 'center' }}>
              {lockError}
            </Text>
          )}
          <TouchableOpacity
            onPress={() => void verifyAppUnlock()}
            disabled={isUnlocking || loggingOutFromLock}
            style={{
              minHeight: 52,
              alignSelf: 'stretch',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 24,
              borderRadius: 14,
              backgroundColor: '#2563eb',
              opacity: isUnlocking ? 0.7 : 1,
            }}
          >
            {isUnlocking ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700' }}>Buka dengan biometrik</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            onPress={exitToPasswordLogin}
            disabled={isUnlocking || loggingOutFromLock}
            style={{ paddingVertical: 18 }}
          >
            {loggingOutFromLock ? (
              <ActivityIndicator color="#64748b" />
            ) : (
              <Text style={{ color: isDark ? '#cbd5e1' : '#475569', fontSize: 14, fontWeight: '600' }}>
                Keluar dan gunakan kata sandi
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <RootNavigation />
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

