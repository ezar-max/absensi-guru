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
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { Radius, Typography } from '../../src/constants/theme';

export default function ProfileScreen() {
  const { user, classes, logout, appLockEnabled, setAppLockEnabled } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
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

  // Inisial avatar
  const initials = (user?.name || 'Sekretaris')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: 96 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {/* Header Title */}
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Profil & Pengaturan</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>Kelola akun sekretaris dan preferensi aplikasi</Text>
        </View>

        {/* Profil Sekretaris Card */}
        <View style={styles.profileCard}>
          <View style={styles.profileAccent} />
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>{initials}</Text>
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

            <View style={styles.roleBadge}>
              <Shield size={12} color="#0056b3" style={{ marginRight: 4 }} />
              <Text style={styles.roleText}>Sekretaris Kelas</Text>
            </View>
          </View>
        </View>

        {/* Kelas yang Ditugaskan */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <BookOpen size={16} color="#0056b3" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Kelas yang Ditugaskan</Text>
          </View>

          <View style={styles.classesList}>
            {classes.length > 0 ? (
              classes.map((c) => (
                <View key={c.id} style={styles.classItem}>
                  <View style={styles.classDot} />
                  <Text style={styles.className}>{c.name}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.emptyText}>Tidak ada kelas yang terhubung ke akun Anda</Text>
            )}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeaderRow}>
            <Shield size={16} color="#0056b3" style={{ marginRight: 6 }} />
            <Text style={styles.sectionTitle}>Keamanan Aplikasi</Text>
          </View>
          <View style={styles.serverInfoBox}>
            <Text style={styles.serverInfoLabel}>
              {appLockEnabled
                ? 'Kunci biometrik aktif setiap kali kembali ke aplikasi.'
                : 'Kunci biometrik belum aktif. Login tetap menggunakan kata sandi.'}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.serverConfigBtn}
            onPress={handleAppLockSettings}
            disabled={updatingAppLock}
            activeOpacity={0.8}
          >
            {updatingAppLock ? (
              <ActivityIndicator size="small" color="#0056b3" />
            ) : (
              <Text style={styles.serverConfigBtnText}>
                {appLockEnabled ? 'Nonaktifkan Kunci Aplikasi' : 'Atur Kunci Biometrik'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Tentang Aplikasi & Sekolah */}
        <View style={styles.aboutCard}>
          <Image
            source={require('../../assets/logo-tutwuri.png')}
            style={styles.aboutLogo}
            resizeMode="contain"
          />
          <Text style={styles.aboutSchoolName}>SMKN 1 GUNUNGPUTRI</Text>
          <Text style={styles.aboutAppTitle}>Sistem Absensi Guru Digital</Text>
          <Text style={styles.aboutVersion}>Versi 1.0.0 — Build 2026</Text>
          <Text style={styles.aboutMotto}>"Disiplin Hari Ini, Prestasi Esok Nanti"</Text>
        </View>

        {/* Tombol Logout */}
        <TouchableOpacity
          onPress={handleLogout}
          disabled={loggingOut}
          style={styles.logoutBtn}
          activeOpacity={0.85}
        >
          {loggingOut ? (
            <ActivityIndicator size="small" color="#dc2626" />
          ) : (
            <>
              <LogOut size={16} color="#dc2626" style={{ marginRight: 8 }} />
              <Text style={styles.logoutText}>Keluar dari Aplikasi</Text>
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
    fontSize: 22,
    color: '#0f172a',
  },
  headerSubtitle: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  profileCard: {
    backgroundColor: '#0056b3',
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
    backgroundColor: '#ffffff',
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.38)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#002d61',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarInitials: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 22,
    color: '#0056b3',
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
    borderWidth: 0,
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
    backgroundColor: '#eaf3ff',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    marginTop: 10,
  },
  roleText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 11,
    color: '#0056b3',
  },
  sectionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 22,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#f1f5f9',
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
    color: '#0f172a',
  },
  classesList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  classItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  classDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0056b3',
    marginRight: 6,
  },
  className: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
    color: '#0056b3',
  },
  emptyText: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 12,
    color: '#94a3b8',
    fontStyle: 'italic',
  },
  serverInfoBox: {
    backgroundColor: '#f8fafc',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 10,
  },
  serverInfoLabel: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11,
    color: '#64748b',
    marginBottom: 2,
  },
  serverConfigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  serverConfigBtnText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 12,
    color: '#0056b3',
  },
  themeOptionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  themeBtn: {
    flex: 1,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  themeBtnActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#0056b3',
  },
  themeBtnText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    color: '#64748b',
  },
  themeBtnTextActive: {
    color: '#0056b3',
    fontFamily: Typography.fontFamily.bold,
  },
  aboutCard: {
    backgroundColor: '#fff7ed',
    borderRadius: Radius.card,
    padding: 18,
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  aboutLogo: {
    width: 42,
    height: 42,
    marginBottom: 6,
  },
  aboutSchoolName: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
    color: '#c2410c',
    letterSpacing: 1,
  },
  aboutAppTitle: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    color: '#0f172a',
    marginTop: 1,
  },
  aboutVersion: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 10,
    color: '#94a3b8',
    marginTop: 2,
  },
  aboutMotto: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11,
    color: '#ea580c',
    fontStyle: 'italic',
    marginTop: 8,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1.2,
    borderColor: '#fca5a5',
    paddingVertical: 12,
    borderRadius: Radius.button,
  },
  logoutText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
    color: '#dc2626',
  },
});
