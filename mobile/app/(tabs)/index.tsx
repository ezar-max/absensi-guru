import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowRight, Bell, CheckCircle, CircleDashed, Star } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { Radius, Spacing, Typography } from '../../src/constants/theme';
import { EmptyState } from '../../src/components/EmptyState';
import { Toast } from '../../src/components/Toast';
import { api, getErrorMessage, isPasswordChangeRequiredError } from '../../src/services/api';

interface ScheduleEvaluation {
  schedule_id: number | null;
  evaluation_id: number | null;
  class: string;
  period: string;
  start: string;
  end: string;
  subject: string;
  teacher: string;
  rating: string | null;
  rating_label: string | null;
  teacher_present: boolean | null;
  note: string | null;
  created_at: string | null;
}

interface TodayResponse {
  server_time: string;
  holiday: { name: string; date: string } | null;
  data: ScheduleEvaluation[];
}

interface Reminder {
  id: number;
  title: string;
  message: string;
  period?: string | null;
  start?: string | null;
  end?: string | null;
  sender?: string | null;
  read: boolean;
  created_at?: string;
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const [schedules, setSchedules] = useState<ScheduleEvaluation[]>([]);
  const [serverTime, setServerTime] = useState(new Date().toISOString());
  const [holiday, setHoliday] = useState<TodayResponse['holiday']>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [remindersLoading, setRemindersLoading] = useState(false);
  const [remindersError, setRemindersError] = useState<string | null>(null);
  const [notificationsVisible, setNotificationsVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  };

  const fetchToday = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) setRefreshing(true);

    try {
      const response = await api.get<TodayResponse>('/teacher-ratings/today');
      setSchedules(response.data.data);
      setServerTime(response.data.server_time);
      setHoliday(response.data.holiday);
    } catch (error) {
      if (!isPasswordChangeRequiredError(error)) {
        showToast(getErrorMessage(error), 'error');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchReminders = useCallback(async () => {
    setRemindersLoading(true);
    try {
      const response = await api.get('/notifications');
      const items: Reminder[] = response.data.data ?? [];
      setReminders(items);
      setRemindersError(null);
    } catch (error: any) {
      setRemindersError(getErrorMessage(error));
      if (!isPasswordChangeRequiredError(error)) {
        console.warn('Gagal mengambil pengingat admin:', error?.config?.baseURL, error?.config?.url, error?.message);
      }
    } finally {
      setRemindersLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchToday();
    void fetchReminders();

    const interval = setInterval(() => {
      void fetchToday();
      void fetchReminders();
    }, 60000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void fetchToday();
        void fetchReminders();
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [fetchReminders, fetchToday]);

  const stats = useMemo(() => {
    const filled = schedules.filter((item) => item.rating !== null || item.teacher_present === false).length;
    return {
      total: schedules.length,
      filled,
      pending: schedules.length - filled,
      percent: schedules.length ? Math.round((filled / schedules.length) * 100) : 0,
    };
  }, [schedules]);

  const activities = useMemo(
    () => schedules
      .filter((item) => item.rating !== null || item.teacher_present === false)
      .sort((a, b) => (b.created_at ?? '').localeCompare(a.created_at ?? ''))
      .slice(0, 5),
    [schedules]
  );

  const formattedDate = useMemo(
    () => new Date(serverTime).toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
    [serverTime]
  );

  const markReminderRead = async (reminder: Reminder) => {
    try {
      await api.post(`/notifications/${reminder.id}/read`);
      setReminders((current) => current.map((item) => (
        item.id === reminder.id ? { ...item, read: true } : item
      )));
      void queryClient.invalidateQueries({ queryKey: ['tab-badges'] });
    } catch (error) {
      showToast(getErrorMessage(error), 'error');
    }
  };

  const progressWidth = `${stats.percent}%` as `${number}%`;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colors.bg }]}>
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onDismiss={() => setToastVisible(false)}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: 96 + insets.bottom }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              void Promise.all([fetchToday(true), fetchReminders()]);
              void queryClient.invalidateQueries({ queryKey: ['tab-badges'] });
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerTop}>
          <View>
            <Text style={[styles.dateEyebrow, { color: colors.textMuted }]}>{formattedDate.toUpperCase()}</Text>
            <Text style={[styles.greeting, { color: colors.text }]}>Halo, {user?.name?.split(' ')[0]}! 👋</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>Siap melakukan monitoring hari ini?</Text>
          </View>
          <TouchableOpacity
            onPress={() => setNotificationsVisible(true)}
            style={[styles.bellButton, { backgroundColor: colors.surface }]}
            accessibilityLabel="Lihat semua notifikasi"
          >
            <Bell size={20} color={colors.primary} />
            {reminders.some((item) => !item.read) && <View style={styles.unreadDot} />}
          </TouchableOpacity>
        </View>

        <View style={[styles.progressHero, { backgroundColor: colors.primarySolid }]}>
          <View pointerEvents="none" style={styles.heroOrbLarge} />
          <View pointerEvents="none" style={styles.heroOrbSmall} />
          <View style={styles.heroHeader}>
            <View>
              <Text style={styles.heroEyebrow}>PROGRES HARI INI</Text>
              <Text style={styles.heroTitle}>Monitoring Guru</Text>
            </View>
            <View style={styles.heroIcon}>
              <CheckCircle size={21} color="#ffffff" />
            </View>
          </View>
          {loading ? (
            <ActivityIndicator style={styles.summaryLoader} color="#ffffff" />
          ) : (
            <View style={styles.heroProgressRow}>
              <View style={styles.heroPercentBlock}>
                <Text style={styles.heroPercent}>{stats.percent}%</Text>
                <Text style={styles.heroPercentLabel}>selesai</Text>
              </View>
              <View style={styles.heroDetails}>
                <Text style={styles.heroCount}>{stats.filled}<Text style={styles.heroCountTotal}> / {stats.total}</Text></Text>
                <Text style={styles.heroDetailLabel}>penilaian tercatat</Text>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressBar, { width: progressWidth }]} />
                </View>
                <Text style={styles.progressCaption}>
                  {stats.pending === 0 ? 'Semua jadwal sudah dipantau 🎉' : `${stats.pending} jadwal menunggu`}
                </Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.statIcon, { backgroundColor: colors.successSoft }]}>
              <CheckCircle size={18} color={colors.success} />
            </View>
            <Text style={[styles.statNumber, { color: colors.text }]}>{stats.filled}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Sudah Diisi Hari Ini</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={[styles.statIcon, { backgroundColor: colors.warningSoft }]}>
              <CircleDashed size={18} color={colors.warning} />
            </View>
            <Text style={[styles.statNumber, { color: colors.text }]}>{stats.pending}</Text>
            <Text style={[styles.statLabel, { color: colors.textMuted }]}>Belum Diisi</Text>
          </View>
        </View>

        {holiday && (
          <View style={[styles.holidayCard, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }]}>
            <Text style={[styles.holidayTitle, { color: colors.text }]}>Hari ini libur sekolah</Text>
            <Text style={[styles.holidayText, { color: colors.textMuted }]}>{holiday.name}</Text>
          </View>
        )}

        <TouchableOpacity
          activeOpacity={0.88}
          onPress={() => router.push('/(tabs)/rating')}
          style={[styles.startButton, { backgroundColor: colors.primarySolid }]}
        >
          <View style={styles.startCopy}>
            <Text style={styles.startTitle}>Mulai Monitoring</Text>
            <Text style={styles.startSubtitle}>Isi penilaian guru untuk jadwal hari ini</Text>
          </View>
          <ArrowRight size={20} color="#ffffff" />
        </TouchableOpacity>

        <View style={styles.activityHeader}>
          <Text style={[styles.activityTitle, { color: colors.text }]}>Aktivitas Terbaru</Text>
          {activities.length > 0 && (
            <TouchableOpacity onPress={() => router.push('/(tabs)/history')}>
              <Text style={[styles.seeAllText, { color: colors.primary }]}>Lihat riwayat</Text>
            </TouchableOpacity>
          )}
        </View>

        {loading ? (
          <ActivityIndicator style={styles.activityLoader} color={colors.primary} />
        ) : activities.length === 0 ? (
          <EmptyState
            title="Belum Ada Penilaian Hari Ini"
            message="Penilaian yang sudah diinput hari ini akan muncul di sini."
          />
        ) : (
          activities.map((item) => (
            <View key={item.evaluation_id ?? item.schedule_id} style={[styles.activityRow, { borderBottomColor: colors.border }]}>
              <View style={[styles.activityIcon, { backgroundColor: colors.primarySoft }]}>
                <Star size={15} color={colors.primary} />
              </View>
              <View style={styles.activityCopy}>
                <Text style={[styles.activityClass, { color: colors.text }]}>{item.class}</Text>
                <Text style={[styles.activityDescription, { color: colors.textMuted }]}>
                  {item.subject} · {item.teacher}
                </Text>
              </View>
              <Text style={[styles.activityRating, { color: item.teacher_present === false || item.rating === 'kurang' ? colors.dangerText : colors.successText }]}>
                {item.teacher_present === false ? 'Tidak hadir' : item.rating_label}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        visible={notificationsVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setNotificationsVisible(false)}
      >
        <View style={[styles.modalRoot, { backgroundColor: colors.overlay }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setNotificationsVisible(false)} />
          <View style={[styles.notificationCard, { backgroundColor: colors.surface }]}>
            <View style={styles.notificationHeader}>
              <View style={[styles.reminderIcon, { backgroundColor: colors.primarySoft }]}>
                <Bell size={21} color={colors.primary} />
              </View>
              <Text style={[styles.notificationTitle, { color: colors.text }]}>Notifikasi</Text>
              <TouchableOpacity onPress={() => setNotificationsVisible(false)} hitSlop={8}>
                <Text style={[styles.closeNotificationsText, { color: colors.primary }]}>Tutup</Text>
              </TouchableOpacity>
            </View>

            {remindersError && (
              <Text style={styles.remindersError}>{remindersError}</Text>
            )}

            {remindersLoading && reminders.length === 0 ? (
              <ActivityIndicator size="large" color={colors.primary} style={styles.remindersLoader} />
            ) : reminders.length === 0 ? (
              <Text style={[styles.emptyReminders, { color: colors.textMuted }]}>
                {remindersError ? 'Notifikasi belum dapat dimuat.' : 'Belum ada notifikasi.'}
              </Text>
            ) : (
              <ScrollView style={styles.remindersList} showsVerticalScrollIndicator={false}>
                {reminders.map((reminder) => (
                  <View key={reminder.id} style={[styles.reminderItem, { borderBottomColor: colors.border }]}>
                    <View style={styles.reminderItemHeader}>
                      <Text style={[styles.reminderTitle, { color: colors.text }]}>{reminder.title}</Text>
                      <View style={[styles.readBadge, { backgroundColor: reminder.read ? colors.border : colors.primarySoft }]}>
                        <Text style={[styles.readBadgeText, { color: reminder.read ? colors.textMuted : colors.primary }]}>
                          {reminder.read ? 'Dibaca' : 'Baru'}
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.reminderSender, { color: colors.textMuted }]}>
                      {reminder.sender || 'Pengingat dari Admin'}
                    </Text>
                    <Text style={[styles.reminderMessage, { color: colors.textSecondary }]}>
                      {reminder.message}
                    </Text>
                    {reminder.period && (
                      <Text style={[styles.reminderPeriod, { color: colors.primary }]}>
                        {reminder.period}
                        {reminder.start ? ` · ${reminder.start}-${reminder.end}` : ''}
                      </Text>
                    )}
                    {reminder.created_at && (
                      <Text style={[styles.reminderDate, { color: colors.textMuted }]}>
                        {new Date(reminder.created_at).toLocaleString('id-ID')}
                      </Text>
                    )}
                    {!reminder.read && (
                      <TouchableOpacity
                        onPress={() => void markReminderRead(reminder)}
                        style={[styles.reminderButton, { backgroundColor: colors.primarySolid }]}
                      >
                        <Text style={styles.reminderButtonText}>Tandai dibaca</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, paddingBottom: 100 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  dateEyebrow: { fontFamily: Typography.fontFamily.medium, fontSize: 10, letterSpacing: 0.3 },
  greeting: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: Typography.titleScreen.fontSize,
    lineHeight: Typography.titleScreen.lineHeight,
    marginTop: 6,
  },
  subtitle: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: Typography.caption.fontSize,
    lineHeight: Typography.caption.lineHeight,
    marginTop: 3,
  },
  bellButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  unreadDot: { position: 'absolute', top: 8, right: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: '#ef4444' },
  progressHero: {
    borderRadius: 28,
    padding: 19,
    marginBottom: 12,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0056b3',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 18,
    elevation: 5,
  },
  heroOrbLarge: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    right: -44,
    top: -62,
    backgroundColor: 'rgba(255,255,255,0.10)',
  },
  heroOrbSmall: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    right: 68,
    bottom: -62,
    backgroundColor: 'rgba(255,255,255,0.07)',
  },
  heroHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  heroEyebrow: { fontFamily: Typography.fontFamily.bold, fontSize: 9, letterSpacing: 1.2, color: 'rgba(255,255,255,0.72)' },
  heroTitle: { color: '#ffffff', fontFamily: Typography.fontFamily.bold, fontSize: 16, marginTop: 4 },
  heroIcon: { width: 42, height: 42, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  heroProgressRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  heroPercentBlock: { width: 82, height: 82, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  heroPercent: { color: '#ffffff', fontFamily: Typography.fontFamily.bold, fontSize: 23 },
  heroPercentLabel: { color: 'rgba(255,255,255,0.74)', fontFamily: Typography.fontFamily.medium, fontSize: 10, marginTop: 1 },
  heroDetails: { flex: 1 },
  heroCount: { color: '#ffffff', fontFamily: Typography.fontFamily.bold, fontSize: 22 },
  heroCountTotal: { color: 'rgba(255,255,255,0.72)', fontFamily: Typography.fontFamily.medium, fontSize: 15 },
  heroDetailLabel: { color: 'rgba(255,255,255,0.76)', fontFamily: Typography.fontFamily.medium, fontSize: 10, marginTop: 1 },
  summaryLoader: { marginVertical: 24 },
  progressTrack: { height: 7, borderRadius: 5, overflow: 'hidden', marginTop: 8, backgroundColor: 'rgba(255,255,255,0.22)' },
  progressBar: { height: '100%', borderRadius: 5, backgroundColor: '#ffffff' },
  progressCaption: { color: 'rgba(255,255,255,0.78)', fontFamily: Typography.fontFamily.medium, fontSize: 9, marginTop: 6 },
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  statCard: {
    flex: 1,
    minHeight: 112,
    borderWidth: 1,
    borderRadius: 22,
    padding: 13,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  statIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statNumber: { fontFamily: Typography.fontFamily.bold, fontSize: 21, marginTop: 8 },
  statLabel: { fontFamily: Typography.fontFamily.medium, fontSize: 10, marginTop: 2 },
  holidayCard: { borderRadius: Radius.lg, padding: 12, marginBottom: 12 },
  holidayTitle: { fontFamily: Typography.fontFamily.bold, fontSize: 13 },
  holidayText: { fontFamily: Typography.fontFamily.medium, fontSize: 11, marginTop: 3 },
  startButton: { minHeight: 62, borderRadius: Radius.lg, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, marginBottom: 20 },
  startCopy: { flex: 1 },
  startTitle: { color: '#ffffff', fontFamily: Typography.fontFamily.bold, fontSize: 14 },
  startSubtitle: { color: 'rgba(255,255,255,0.85)', fontFamily: Typography.fontFamily.medium, fontSize: 10, marginTop: 3 },
  activityHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  activityTitle: { fontFamily: Typography.fontFamily.bold, fontSize: 16 },
  seeAllText: { fontFamily: Typography.fontFamily.bold, fontSize: 11 },
  activityLoader: { marginVertical: 24 },
  activityRow: { minHeight: 62, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', paddingVertical: 9 },
  activityIcon: { width: 32, height: 32, borderRadius: 11, backgroundColor: '#eff6ff', alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  activityCopy: { flex: 1 },
  activityClass: { fontFamily: Typography.fontFamily.bold, fontSize: 12 },
  activityDescription: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginTop: 3 },
  activityRating: { fontFamily: Typography.fontFamily.bold, fontSize: 10, marginLeft: 6 },
  modalRoot: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15, 23, 42, 0.48)', paddingHorizontal: 22 },
  notificationCard: { width: '100%', maxWidth: 390, maxHeight: '80%', borderRadius: 22, padding: 18 },
  notificationHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  notificationTitle: { flex: 1, fontFamily: Typography.fontFamily.bold, fontSize: 17, marginLeft: 10 },
  closeNotificationsText: { fontFamily: Typography.fontFamily.bold, fontSize: 12 },
  remindersLoader: { marginVertical: 28 },
  remindersError: { color: '#dc2626', fontFamily: Typography.fontFamily.medium, fontSize: 12, marginBottom: 8 },
  emptyReminders: { fontFamily: Typography.fontFamily.medium, fontSize: 13, textAlign: 'center', paddingVertical: 24 },
  remindersList: { flexGrow: 0 },
  reminderItem: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 12 },
  reminderItemHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  readBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  readBadgeText: { fontFamily: Typography.fontFamily.bold, fontSize: 9 },
  reminderIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  reminderCopy: { flex: 1, marginLeft: 10 },
  reminderTitle: { fontFamily: Typography.fontFamily.bold, fontSize: 14 },
  reminderSender: { fontFamily: Typography.fontFamily.medium, fontSize: 10, marginTop: 3 },
  reminderMessage: { fontFamily: Typography.fontFamily.medium, fontSize: 12, lineHeight: 19, marginTop: 14 },
  reminderPeriod: { fontFamily: Typography.fontFamily.bold, fontSize: 11, marginTop: 10 },
  reminderDate: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginTop: 8 },
  reminderButton: { height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', marginTop: 10, paddingHorizontal: 12, alignSelf: 'flex-start' },
  reminderButtonText: { color: '#ffffff', fontFamily: Typography.fontFamily.bold, fontSize: 12 },
});
