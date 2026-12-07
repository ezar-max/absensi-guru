import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  LogOut,
  Shield,
  BookOpen,
  Sun,
  Moon,
  Smartphone,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { Radius, Typography } from '../../src/constants/theme';

const THEME_OPTIONS = [
  { key: 'system' as const, label: 'Sistem', Icon: Smartphone },
  { key: 'light' as const, label: 'Terang', Icon: Sun },
  { key: 'dark' as const, label: 'Gelap', Icon: Moon },
];

export default function ProfileScreen() {
  const { user, classes, logout, appLockEnabled, setAppLockEnabled } = useAuth();
  const router = useRouter();
  const { mode, isDark, colors, setMode } = useTheme();
  const insets = useSafeAreaInsets();

  const [loggingOut, setLoggingOut] = useState(false);
  const [updatingAppLock, setUpdatingAppLock] = useState(false);

  const handleAppLockSettings = () => {
    if (!appLockEnabled) {
      router.push('/(auth)/biometric-setup?returnTo=profile');
      return;
    }

    Alert.alert(
      'Nonaktifkan kunci aplikasi?',
      'Setelah dinonaktifkan, aplikasi tidak akan meminta biometrik saat dibuka kembali.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Nonaktifkan',
          style: 'destructive',
          onPress: async () => {
            setUpdatingAppLock(true);
            try {
              await setAppLockEnabled(false);
            } catch (error: unknown) {
              Alert.alert(
                'Pengaturan gagal disimpan',
                error instanceof Error ? error.message : 'Kunci aplikasi tidak dapat diperbarui.'
              );
            } finally {
              setUpdatingAppLock(false);
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert(
      'Konfirmasi Keluar',
      'Apakah Anda yakin ingin keluar dari akun sekretaris?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: async () => {
            setLoggingOut(true);
            await logout();
            setLoggingOut(false);
          },
        },
      ]
    );
  };

  const initials = (user?.name || 'Sekretaris')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 96 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Title */}
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Profil & Pengaturan</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
            Kelola akun sekretaris dan preferensi aplikasi
          </Text>
        </View>

        {/* Profil Sekretaris Card */}
        <View style={[styles.profileCard, { backgroundColor: colors.primarySolid }]}>
          <View style={styles.profileAccent} />
          <View style={[styles.avatarCircle, { backgroundColor: isDark ? '#0f172a' : '#ffffff' }]}>
            <Text style={[styles.avatarInitials, { color: colors.primary }]}>{initials}</Text>
          </View>
          <View style={styles.profileDetails}>
            <Text style={styles.userName}>{user?.name}</Text>
            {user?.nis ? (
              <View style={styles.nisPill}>
                <Text style={styles.nisText}>NIS: {user.nis}</Text>
              </View>
            ) : (
              <Text style={styles.userEmail}>{user?.email}</Text>
            )}

            <View style={[styles.roleBadge, { backgroundColor: isDark ? 'rgba(255,255,255,0.16)' : '#eaf3ff' }]}>
              <Shield size={12} color={isDark ? '#ffffff' : '#0056b3'} style={{ marginRight: 4 }} />
              <Text style={[styles.roleText, { color: isDark ? '#ffffff' : '#0056b3' }]}>Sekretaris Kelas</Text>
            </View>
          </View>
        </View>

        {/* Kelas yang Ditugaskan */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.sectionHeaderRow}>
            <BookOpen size={16} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Kelas yang Ditugaskan</Text>
          </View>

          <View style={styles.classesList}>
            {classes.length > 0 ? (
              classes.map((c) => (
                <View
                  key={c.id}
                  style={[
                    styles.classItem,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: isDark ? 'rgba(85, 200, 255, 0.32)' : '#bfdbfe',
                    },
                  ]}
                >
                  <View style={[styles.classDot, { backgroundColor: colors.primary }]} />
                  <Text style={[styles.className, { color: colors.primary }]}>{c.name}</Text>
                </View>
              ))
            ) : (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Tidak ada kelas yang terhubung ke akun Anda
              </Text>
            )}
          </View>
        </View>

        {/* Tema Aplikasi */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.sectionHeaderRow}>
            {isDark ? (
              <Moon size={16} color={colors.primary} style={{ marginRight: 6 }} />
            ) : (
              <Sun size={16} color={colors.primary} style={{ marginRight: 6 }} />
            )}
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Tema Aplikasi</Text>
          </View>
          <Text style={[styles.themeHint, { color: colors.textMuted }]}>
            Sesuaikan tampilan terang, gelap, atau ikuti tema sistem perangkat.
          </Text>
          <View style={styles.themeOptionsRow}>
            {THEME_OPTIONS.map(({ key, label, Icon }) => {
              const active = mode === key;
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => void setMode(key)}
                  activeOpacity={0.8}
                  style={[
                    styles.themeBtn,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.inputBg,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Icon size={14} color={active ? colors.primary : colors.textMuted} />
                  <Text
                    style={[
                      styles.themeBtnText,
                      {
                        color: active ? colors.primary : colors.textMuted,
                        fontFamily: active ? Typography.fontFamily.bold : Typography.fontFamily.medium,
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Keamanan Aplikasi */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.sectionHeaderRow}>
            <Shield size={16} color={colors.primary} style={{ marginRight: 6 }} />
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Keamanan Aplikasi</Text>
          </View>
          <View style={[styles.serverInfoBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
            <Text style={[styles.serverInfoLabel, { color: colors.textMuted }]}>
              {appLockEnabled
                ? 'Kunci biometrik aktif setiap kali kembali ke aplikasi.'
                : 'Kunci biometrik belum aktif. Login tetap menggunakan kata sandi.'}
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.serverConfigBtn,
              {
                backgroundColor: colors.primarySoft,
                borderColor: isDark ? 'rgba(85, 200, 255, 0.32)' : '#bfdbfe',
              },
            ]}
            onPress={handleAppLockSettings}
            disabled={updatingAppLock}
            activeOpacity={0.8}
          >
            {updatingAppLock ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={[styles.serverConfigBtnText, { color: colors.primary }]}>
                {appLockEnabled ? 'Nonaktifkan Kunci Aplikasi' : 'Atur Kunci Biometrik'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Tentang Aplikasi & Sekolah */}
        <View
          style={[
            styles.aboutCard,
            {
              backgroundColor: colors.accentSoft,
              borderColor: isDark ? 'rgba(251, 146, 60, 0.32)' : '#fed7aa',
            },
          ]}
        >
          <Image
            source={require('../../assets/logo-tutwuri.png')}
            style={styles.aboutLogo}
            resizeMode="contain"
          />
          <Text style={[styles.aboutSchoolName, { color: colors.accentText }]}>SMKN 1 GUNUNGPUTRI</Text>
          <Text style={[styles.aboutAppTitle, { color: colors.text }]}>Sistem Absensi Guru Digital</Text>
          <Text style={[styles.aboutVersion, { color: colors.textMuted }]}>Versi 1.0.1 — Build 2026</Text>
          <Text style={[styles.aboutMotto, { color: colors.accent }]}>"Disiplin Hari Ini, Prestasi Esok Nanti"</Text>
        </View>

        {/* Tombol Logout */}
        <TouchableOpacity
          onPress={handleLogout}
          disabled={loggingOut}
          style={[
            styles.logoutBtn,
            {
              backgroundColor: colors.dangerSoft,
              borderColor: isDark ? 'rgba(248, 113, 113, 0.38)' : '#fca5a5',
            },
          ]}
          activeOpacity={0.85}
        >
          {loggingOut ? (
            <ActivityIndicator size="small" color={colors.dangerText} />
          ) : (
            <>
              <LogOut size={16} color={colors.dangerText} style={{ marginRight: 8 }} />
              <Text style={[styles.logoutText, { color: colors.dangerText }]}>Keluar dari Aplikasi</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 92,
  },
  header: {
    marginBottom: 16,
  },
  headerTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: Typography.titleScreen.fontSize,
    lineHeight: Typography.titleScreen.lineHeight,
  },
  headerSubtitle: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: Typography.caption.fontSize,
    lineHeight: Typography.caption.lineHeight,
    marginTop: 2,
  },
  profileCard: {
    borderRadius: 24,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 16,
    overflow: 'hidden',
    shadowColor: '#0056b3',
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 4,
  },
  profileAccent: {
    position: 'absolute',
    width: 176,
    height: 176,
    borderRadius: 88,
    right: -80,
    top: -105,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.38)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#002d61',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarInitials: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 22,
    letterSpacing: 1,
  },
  profileDetails: { flex: 1, alignItems: 'flex-start' },
  userName: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 18,
    color: '#ffffff',
    textAlign: 'left',
  },
  nisPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 12,
    marginTop: 4,
  },
  nisText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 12,
    color: '#ffffff',
  },
  userEmail: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 12,
    color: 'rgba(255,255,255,0.78)',
    marginTop: 3,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    marginTop: 10,
  },
  roleText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 11,
  },
  sectionCard: {
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 14,
  },
  classesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  classItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  classDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  className: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
  },
  emptyText: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 12,
    fontStyle: 'italic',
  },
  themeHint: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 11.5,
    lineHeight: 16,
  },
  themeOptionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  themeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  themeBtnText: {
    fontSize: 12,
  },
  serverInfoBox: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  serverInfoLabel: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11.5,
    lineHeight: 17,
  },
  serverConfigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  serverConfigBtnText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 12,
  },
  aboutCard: {
    borderRadius: Radius.card,
    padding: 18,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
  },
  aboutLogo: {
    width: 42,
    height: 42,
    marginBottom: 6,
  },
  aboutSchoolName: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
    letterSpacing: 1,
  },
  aboutAppTitle: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    marginTop: 1,
  },
  aboutVersion: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 10,
    marginTop: 2,
  },
  aboutMotto: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11,
    fontStyle: 'italic',
    marginTop: 8,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.2,
    paddingVertical: 12,
    borderRadius: Radius.button,
  },
  logoutText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
  },
});
