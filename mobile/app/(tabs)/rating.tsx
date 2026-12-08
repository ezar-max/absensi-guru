import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Layers,
  RefreshCw,
  School,
  Search,
  Star,
  User,
  UserCheck,
  UserX,
  X,
} from 'lucide-react-native';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/context/ThemeContext';
import { Radius, Spacing, Typography } from '../../src/constants/theme';
import { Toast } from '../../src/components/Toast';
import { api, getErrorMessage } from '../../src/services/api';

interface ClassOption {
  id: number;
  name: string;
  major: string;
}

interface PeriodOption {
  id: number;
  label: string;
  start: string;
  end: string;
}

interface SubjectOption {
  id: number;
  name: string;
}

interface TeacherOption {
  id: number;
  name: string;
  subject_ids: number[];
}

interface RatingOption {
  value: string;
  label: string;
  criteria: string;
}

interface OptionsResponse {
  classes: ClassOption[];
  periods: PeriodOption[];
  subjects: SubjectOption[];
  teachers: TeacherOption[];
  ratings: RatingOption[];
}

interface TodayEntry {
  schedule_id: number | null;
  evaluation_id: number | null;
  class_id: number;
  period_id: number;
  period_end_id: number;
  period_ids: number[];
  subject_id: number;
  teacher_id: number;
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
  attendance_locked: boolean;
  attendance_status: 'kosong' | 'izin' | 'sakit' | 'dinas' | null;
  attendance_status_label: string | null;
  created_at: string | null;
}

interface TodayResponse {
  server_time: string;
  active_period_id: number | null;
  holiday: { name: string; date: string } | null;
  data: TodayEntry[];
}

type PickerName = 'major' | 'class' | 'period' | 'period_end' | 'subject' | 'teacher';

interface PickerChoice {
  id: number;
  label: string;
  detail?: string;
}

export default function TeacherRatingScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { classes: authClasses } = useAuth();
  const queryClient = useQueryClient();

  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [periods, setPeriods] = useState<PeriodOption[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [ratingOptions, setRatingOptions] = useState<RatingOption[]>([]);
  const [todayEntries, setTodayEntries] = useState<TodayEntry[]>([]);
  const [serverTime, setServerTime] = useState(new Date().toISOString());
  const [activePeriodId, setActivePeriodId] = useState<number | null>(null);
  const [holiday, setHoliday] = useState<TodayResponse['holiday']>(null);
  const [classId, setClassId] = useState<number | null>(null);
  const [major, setMajor] = useState<string | null>(null);
  const [periodId, setPeriodId] = useState<number | null>(null);
  const [periodEndId, setPeriodEndId] = useState<number | null>(null);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [teacherId, setTeacherId] = useState<number | null>(null);
  const [rating, setRating] = useState<string | null>(null);
  const [teacherPresent, setTeacherPresent] = useState<boolean | null>(null);
  const [note, setNote] = useState('');
  const [picker, setPicker] = useState<PickerName | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');
  const [toastVisible, setToastVisible] = useState(false);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToastMessage(message);
    setToastType(type);
    setToastVisible(true);
  };

  // Fallback initial classes dari auth session jika ada
  useEffect(() => {
    if (classes.length === 0 && authClasses && authClasses.length > 0) {
      setClasses(
        authClasses.map((c) => ({
          id: c.id,
          name: c.name,
          major: (c as any).major || c.name.split(' ')[1] || 'Umum',
        }))
      );
    }
  }, [authClasses, classes.length]);

  const fetchData = useCallback(async (manualRefresh = false) => {
    if (manualRefresh) setRefreshing(true);

    try {
      const [todayResponse, optionsResponse] = await Promise.all([
        api.get<TodayResponse>('/teacher-ratings/today'),
        api.get<OptionsResponse>('/teacher-ratings/options'),
      ]);
      const today = todayResponse.data;
      const options = optionsResponse.data;

      setTodayEntries(today.data);
      setServerTime(today.server_time);
      setActivePeriodId(today.active_period_id);
      setHoliday(today.holiday);
      setClasses(options.classes);
      setPeriods(options.periods);
      setSubjects(options.subjects);
      setTeachers(options.teachers);
      setRatingOptions(options.ratings);
      setPeriodId((current) => {
        const classSchedules = today.data.filter((entry) => (
          entry.schedule_id !== null && entry.class_id === classId
        ));
        if (classSchedules.length > 0) {
          const currentSchedule = classSchedules.find((entry) => (
            current !== null && entry.period_ids.includes(current)
          ));
          const activeSchedule = classSchedules.find((entry) => (
            today.active_period_id !== null && entry.period_ids.includes(today.active_period_id)
          ));
          return currentSchedule?.period_id ?? activeSchedule?.period_id ?? classSchedules[0].period_id;
        }

        return today.active_period_id ?? current;
      });
    } catch (error) {
      showToast(getErrorMessage(error), 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [classId]);

  useEffect(() => {
    void fetchData();
    const interval = setInterval(() => void fetchData(), 60000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void fetchData();
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [fetchData]);

  const formattedDate = useMemo(() => new Date(serverTime).toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }), [serverTime]);

  const shortDate = useMemo(() => new Date(serverTime).toLocaleDateString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }), [serverTime]);

  const selectedClass = classes.find((item) => item.id === classId);
  const selectedPeriod = periods.find((item) => item.id === periodId);
  const orderedPeriods = useMemo(
    () => [...periods].sort((a, b) => a.start.localeCompare(b.start)),
    [periods]
  );
  const classScheduleEntries = useMemo(
    () => todayEntries.filter((entry) => entry.schedule_id !== null && entry.class_id === classId),
    [classId, todayEntries]
  );
  const selectedScheduleBlock = classScheduleEntries.find((entry) => (
    periodId !== null && entry.period_ids.includes(periodId)
  ));
  const selectedSubjectId = selectedScheduleBlock?.subject_id ?? subjectId;
  const selectedTeacherId = selectedScheduleBlock?.teacher_id ?? teacherId;
  const selectedSubject = subjects.find((item) => item.id === selectedSubjectId);
  const selectedTeacher = teachers.find((item) => item.id === selectedTeacherId);
  const subjectTeachers = teachers.filter((teacher) => teacher.subject_ids.includes(selectedSubjectId ?? -1));
  const validPeriodEndId = periodEndId !== null
    && (!selectedScheduleBlock || selectedScheduleBlock.period_ids.includes(periodEndId))
    ? periodEndId
    : null;
  const effectivePeriodEndId = validPeriodEndId ?? selectedScheduleBlock?.period_end_id ?? periodId;
  const selectedPeriodEnd = periods.find((item) => item.id === effectivePeriodEndId);
  const periodStartIndex = orderedPeriods.findIndex((item) => item.id === periodId);
  const periodEndIndex = orderedPeriods.findIndex((item) => item.id === effectivePeriodEndId);
  const selectedPeriodRangeIds = periodStartIndex >= 0 && periodEndIndex >= periodStartIndex
    ? orderedPeriods.slice(periodStartIndex, periodEndIndex + 1).map((item) => item.id)
    : [];
  const reportedAbsenceForSlot = todayEntries.find((entry) => (
    entry.attendance_locked
    && entry.class_id === classId
    && selectedPeriodRangeIds.some((selectedId) => entry.period_ids.includes(selectedId))
  ));
  const selectedReportedAbsence = todayEntries.find((entry) => (
    entry.attendance_locked
    && entry.class_id === classId
    && selectedPeriodRangeIds.some((selectedId) => entry.period_ids.includes(selectedId))
    && entry.subject_id === selectedSubjectId
    && entry.teacher_id === selectedTeacherId
  ));
  const savedEntries = todayEntries.filter((entry) => (
    entry.evaluation_id !== null || entry.attendance_locked
  ));
  const hasRequiredDetail = teacherPresent === true
    ? Boolean(rating)
    : teacherPresent === false
      ? Boolean(note.trim())
      : false;

  useEffect(() => {
    if (!selectedReportedAbsence) return;
    setTeacherPresent(false);
    setRating(null);
    setNote(selectedReportedAbsence.note ?? '');
  }, [selectedReportedAbsence]);

  const availableMajors = useMemo(
    () => Array.from(new Set(classes.map((item) => item.major.trim() || 'Umum'))).sort(),
    [classes]
  );
  const filteredClasses = classes.filter((item) => (item.major.trim() || 'Umum') === major);

  const canSubmit = Boolean(
    classId
    && periodId
    && selectedPeriodRangeIds.length > 0
    && selectedSubjectId
    && selectedTeacherId
    && hasRequiredDetail
    && activePeriodId !== null
    && selectedPeriodRangeIds.includes(activePeriodId)
    && !reportedAbsenceForSlot
    && !holiday
    && !saving
  );

  const pickerInfo = useMemo(() => {
    switch (picker) {
      case 'major':
        return { title: 'Pilih Jurusan', icon: <Layers size={18} color={colors.primary} /> };
      case 'class':
        return { title: 'Pilih Kelas', icon: <School size={18} color={colors.primary} /> };
      case 'period':
        return { title: 'Pilih Jam Mulai', icon: <Clock size={18} color={colors.primary} /> };
      case 'period_end':
        return { title: 'Pilih Sampai Jam', icon: <Clock size={18} color={colors.primary} /> };
      case 'subject':
        return { title: 'Pilih Mata Pelajaran', icon: <BookOpen size={18} color={colors.primary} /> };
      case 'teacher':
        return { title: 'Pilih Guru Pengampu', icon: <User size={18} color={colors.primary} /> };
      default:
        return { title: 'Pilih', icon: <Layers size={18} color={colors.primary} /> };
    }
  }, [colors.primary, picker]);

  const pickerChoices = useMemo<PickerChoice[]>(() => {
    if (picker === 'major') {
      return availableMajors.map((name, id) => ({ id, label: name }));
    }
    if (picker === 'class') {
      return filteredClasses.map((item) => ({
        id: item.id,
        label: item.name,
        detail: item.major || undefined,
      }));
    }
    if (picker === 'period') {
      if (classScheduleEntries.length > 0) {
        return classScheduleEntries.map((entry) => {
          const period = periods.find((item) => item.id === entry.period_id);
          return {
            id: entry.period_id,
            label: period?.label ?? entry.period,
            detail: period ? `${period.start} - ${period.end}` : `${entry.start} - ${entry.end}`,
          };
        });
      }
      return orderedPeriods.map((item) => ({
        id: item.id,
        label: item.label,
        detail: `${item.start} - ${item.end}`,
      }));
    }
    if (picker === 'period_end') {
      const startIndex = orderedPeriods.findIndex((item) => item.id === periodId);
      return orderedPeriods
        .filter((item, index) => (
          index >= (startIndex >= 0 ? startIndex : 0)
          && (!selectedScheduleBlock || selectedScheduleBlock.period_ids.includes(item.id))
        ))
        .map((item) => ({
          id: item.id,
          label: item.label,
          detail: `${item.start} - ${item.end}`,
        }));
    }
    if (picker === 'subject') {
      return subjects.map((item) => ({ id: item.id, label: item.name }));
    }
    if (picker === 'teacher') {
      return subjectTeachers.map((item) => ({ id: item.id, label: item.name }));
    }
    return [];
  }, [
    availableMajors,
    classScheduleEntries,
    filteredClasses,
    orderedPeriods,
    periodId,
    periods,
    picker,
    selectedScheduleBlock,
    subjectTeachers,
    subjects,
  ]);

  const filteredPickerChoices = useMemo(() => {
    if (!pickerSearch.trim()) return pickerChoices;
    const q = pickerSearch.toLowerCase().trim();
    return pickerChoices.filter(
      (c) => c.label.toLowerCase().includes(q) || (c.detail && c.detail.toLowerCase().includes(q))
    );
  }, [pickerChoices, pickerSearch]);

  const openPicker = (name: PickerName) => {
    setPickerSearch('');
    setPicker(name);
  };

  const selectPickerChoice = (choice: PickerChoice) => {
    if (picker === 'major') {
      setMajor(choice.label);
      setClassId(null);
      setSubjectId(null);
      setTeacherId(null);
      setPeriodEndId(null);
      setTeacherPresent(null);
      setRating(null);
      setNote('');
    }
    if (picker === 'class') {
      setClassId(choice.id);
      const schedules = todayEntries.filter((entry) => (
        entry.schedule_id !== null && entry.class_id === choice.id
      ));
      const activeSchedule = schedules.find((entry) => (
        activePeriodId !== null && entry.period_ids.includes(activePeriodId)
      ));
      const initialSchedule = activeSchedule ?? schedules[0];
      setPeriodId(initialSchedule?.period_id ?? activePeriodId ?? periodId);
      setSubjectId(null);
      setTeacherId(null);
      setPeriodEndId(null);
      setTeacherPresent(null);
      setRating(null);
      setNote('');
    }
    if (picker === 'period') {
      setPeriodId(choice.id);
      setPeriodEndId(null);
      setSubjectId(null);
      setTeacherId(null);
      setTeacherPresent(null);
      setRating(null);
      setNote('');
    }
    if (picker === 'period_end') {
      setPeriodEndId(choice.id);
      setTeacherPresent(null);
      setRating(null);
      setNote('');
    }
    if (picker === 'subject') {
      setSubjectId(choice.id);
      setTeacherId(null);
      setTeacherPresent(null);
      setRating(null);
      setNote('');
    }
    if (picker === 'teacher') {
      setTeacherId(choice.id);
      setTeacherPresent(null);
      setRating(null);
      setNote('');
    }
    setPicker(null);
  };

  const submitRating = async () => {
    if (!canSubmit || !classId || !periodId || !effectivePeriodEndId || !selectedSubjectId || !selectedTeacherId || teacherPresent === null) {
      return;
    }

    setSaving(true);
    try {
      await api.post('/teacher-ratings', {
        class_id: classId,
        period_id: periodId,
        ...(validPeriodEndId !== null ? { period_end_id: validPeriodEndId } : {}),
        subject_id: selectedSubjectId,
        teacher_id: selectedTeacherId,
        rating: teacherPresent ? rating : null,
        teacher_present: teacherPresent,
        note: note.trim() || null,
      });
      showToast('Penilaian berhasil disimpan.', 'success');
      await fetchData();
      void queryClient.invalidateQueries({ queryKey: ['tab-badges'] });
    } catch (error) {
      showToast(getErrorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  };

  const renderSelectField = (
    label: string,
    value: string | undefined,
    placeholder: string,
    pickerName: PickerName,
    icon: React.ReactNode,
    disabled = false
  ) => {
    const isFilled = Boolean(value);
    return (
      <View style={styles.fieldGroup}>
        <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
        <TouchableOpacity
          activeOpacity={0.75}
          disabled={disabled}
          onPress={() => openPicker(pickerName)}
          style={[
            styles.selectField,
            { backgroundColor: colors.inputBg, borderColor: colors.border },
            isFilled && { backgroundColor: colors.surface, borderColor: colors.primary },
            disabled && { backgroundColor: colors.neutralSoft, opacity: 0.6 },
          ]}
        >
          <View
            style={[
              styles.fieldIconBox,
              { backgroundColor: colors.neutralSoft },
              isFilled && { backgroundColor: colors.primarySoft },
            ]}
          >
            {icon}
          </View>
          <View style={styles.fieldTextBox}>
            <Text
              numberOfLines={1}
              style={[
                styles.selectText,
                isFilled
                  ? [styles.selectTextFilled, { color: colors.text }]
                  : { color: colors.textMuted },
              ]}
            >
              {value ?? placeholder}
            </Text>
          </View>
          <ChevronDown size={17} color={isFilled ? colors.primary : colors.textMuted} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={[styles.screenRoot, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onDismiss={() => setToastVisible(false)}
      />

      <ScrollView
        contentContainerStyle={[styles.contentContainer, { paddingBottom: 96 + insets.bottom }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void fetchData(true)}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressViewOffset={10}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header Bersih & Modern */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View
              style={[
                styles.categoryPill,
                { backgroundColor: colors.accentSoft, borderColor: colors.border },
              ]}
            >
              <View style={[styles.categoryDot, { backgroundColor: colors.accent }]} />
              <Text style={[styles.categoryText, { color: colors.accentText }]}>MONITORING HARIAN</Text>
            </View>
            <View style={[styles.datePill, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
              <CalendarDays size={12} color={colors.primary} style={{ marginRight: 4 }} />
              <Text style={[styles.datePillText, { color: colors.textSecondary }]}>{shortDate}</Text>
            </View>
          </View>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Penilaian Guru</Text>
          <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
            Catat kehadiran dan evaluasi kegiatan belajar mengajar di kelas
          </Text>
        </View>

        {/* Card Formulir Utama */}
        <View style={[styles.formCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textMuted }]}>Menyiapkan data penilaian...</Text>
            </View>
          ) : (
            <>
              <View style={styles.formStepHeader}>
                <View style={[styles.stepNumber, { backgroundColor: colors.accentSoft }]}>
                  <Text style={[styles.stepNumberText, { color: colors.accentText }]}>01</Text>
                </View>
                <View>
                  <Text style={[styles.stepTitle, { color: colors.text }]}>Atur jadwal</Text>
                  <Text style={[styles.stepSubtitle, { color: colors.textMuted }]}>Pilih kelas, waktu, dan mata pelajaran</Text>
                </View>
              </View>
              {renderSelectField(
                'Jurusan',
                major ?? undefined,
                'Pilih jurusan',
                'major',
                <Layers size={16} color={major ? colors.primary : colors.textMuted} />
              )}
              {renderSelectField(
                'Kelas',
                selectedClass?.name,
                major ? 'Pilih kelas' : 'Pilih jurusan terlebih dahulu',
                'class',
                <School size={16} color={selectedClass ? colors.primary : colors.textMuted} />,
                !major
              )}
              {renderSelectField(
                'Jam Mulai',
                selectedPeriod ? `${selectedPeriod.label} · (${selectedPeriod.start} - ${selectedPeriod.end})` : undefined,
                'Pilih jam mulai',
                'period',
                <Clock size={16} color={selectedPeriod ? colors.primary : colors.textMuted} />
              )}
              {renderSelectField(
                'Sampai Jam',
                selectedPeriodEnd ? `${selectedPeriodEnd.label} · (${selectedPeriodEnd.start} - ${selectedPeriodEnd.end})` : undefined,
                'Pilih jam akhir',
                'period_end',
                <Clock size={16} color={selectedPeriodEnd ? colors.primary : colors.textMuted} />,
                !periodId
              )}

              {renderSelectField(
                'Mata Pelajaran',
                selectedScheduleBlock?.subject || selectedSubject?.name,
                'Pilih mata pelajaran',
                'subject',
                <BookOpen size={16} color={selectedSubject ? colors.primary : colors.textMuted} />,
                Boolean(selectedScheduleBlock || selectedReportedAbsence)
              )}
              <View style={[styles.formStepHeader, styles.nextFormStep]}>
                <View style={[styles.stepNumber, { backgroundColor: colors.accentSoft }]}>
                  <Text style={[styles.stepNumberText, { color: colors.accentText }]}>02</Text>
                </View>
                <View>
                  <Text style={[styles.stepTitle, { color: colors.text }]}>Tentukan kehadiran</Text>
                  <Text style={[styles.stepSubtitle, { color: colors.textMuted }]}>Pilih guru dan status kehadirannya</Text>
                </View>
              </View>
              {renderSelectField(
                'Guru Pengampu',
                selectedScheduleBlock?.teacher || selectedTeacher?.name,
                selectedSubjectId ? 'Pilih guru pengampu' : 'Pilih mata pelajaran terlebih dahulu',
                'teacher',
                <User size={16} color={selectedTeacher ? colors.primary : colors.textMuted} />,
                (!selectedSubjectId && !subjectId) || Boolean(selectedScheduleBlock || selectedReportedAbsence)
              )}
              {selectedScheduleBlock && (
                <View
                  style={[
                    styles.notice,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: isDark ? 'rgba(85, 200, 255, 0.32)' : '#bfdbfe',
                    },
                  ]}
                >
                  <CalendarDays size={15} color={colors.primary} />
                  <Text style={[styles.noticeInfoText, { color: colors.primary }]}>
                    Mata pelajaran dan guru mengikuti jadwal kelas yang diatur admin.
                  </Text>
                </View>
              )}

              {reportedAbsenceForSlot && (
                <View
                  style={[
                    styles.notice,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: isDark ? 'rgba(85, 200, 255, 0.32)' : '#bfdbfe',
                    },
                  ]}
                >
                  <AlertCircle size={15} color={colors.primary} />
                  <Text style={[styles.noticeInfoText, { color: colors.primary }]}>
                    {selectedReportedAbsence
                      ? `Data Absensi mencatat ${selectedReportedAbsence.attendance_status_label ?? 'Tidak Hadir'}. Status Tidak Hadir dan keterangannya terisi otomatis.`
                      : `${reportedAbsenceForSlot.teacher} tercatat ${reportedAbsenceForSlot.attendance_status_label ?? 'Tidak Hadir'} di Data Absensi. Pilih guru tersebut agar status dan keterangannya terisi otomatis.`}
                  </Text>
                </View>
              )}

              {/* Status Kehadiran Guru */}
              <View style={styles.fieldGroup}>
                <Text style={[styles.fieldLabel, { color: colors.text }]}>Status Kehadiran Guru</Text>
                <View style={styles.presenceRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setTeacherPresent(true)}
                    disabled={Boolean(reportedAbsenceForSlot) || saving}
                    style={[
                      styles.presenceBtn,
                      teacherPresent === true
                        ? { backgroundColor: colors.successSoft, borderColor: colors.success }
                        : { backgroundColor: colors.inputBg, borderColor: colors.border },
                      (Boolean(reportedAbsenceForSlot) || saving) && { opacity: 0.65 },
                    ]}
                  >
                    <View
                      style={[
                        styles.presenceIconCircle,
                        { backgroundColor: teacherPresent === true ? colors.successSoft : colors.neutralSoft },
                      ]}
                    >
                      <UserCheck size={16} color={teacherPresent === true ? colors.successText : colors.textMuted} />
                    </View>
                    <Text
                      style={[
                        styles.presenceBtnText,
                        teacherPresent === true
                          ? { color: colors.successText, fontFamily: Typography.fontFamily.bold }
                          : { color: colors.textMuted },
                      ]}
                    >
                      Guru Hadir
                    </Text>
                    {teacherPresent === true && <Check size={15} color={colors.successText} />}
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => {
                      setTeacherPresent(false);
                      setRating(null);
                    }}
                    disabled={Boolean(reportedAbsenceForSlot) || saving}
                    style={[
                      styles.presenceBtn,
                      teacherPresent === false
                        ? { backgroundColor: colors.dangerSoft, borderColor: colors.danger }
                        : { backgroundColor: colors.inputBg, borderColor: colors.border },
                      (Boolean(reportedAbsenceForSlot) || saving) && { opacity: 0.65 },
                    ]}
                  >
                    <View
                      style={[
                        styles.presenceIconCircle,
                        { backgroundColor: teacherPresent === false ? colors.dangerSoft : colors.neutralSoft },
                      ]}
                    >
                      <UserX size={16} color={teacherPresent === false ? colors.dangerText : colors.textMuted} />
                    </View>
                    <Text
                      style={[
                        styles.presenceBtnText,
                        teacherPresent === false
                          ? { color: colors.dangerText, fontFamily: Typography.fontFamily.bold }
                          : { color: colors.textMuted },
                      ]}
                    >
                      Tidak Hadir
                    </Text>
                    {teacherPresent === false && <Check size={15} color={colors.dangerText} />}
                  </TouchableOpacity>
                </View>
              </View>

              {classes.length === 0 && (
                <View
                  style={[
                    styles.alertBanner,
                    {
                      backgroundColor: colors.dangerSoft,
                      borderColor: isDark ? 'rgba(248, 113, 113, 0.35)' : '#fca5a5',
                    },
                  ]}
                >
                  <AlertCircle size={15} color={colors.dangerText} style={{ marginRight: 6 }} />
                  <Text style={[styles.alertBannerText, { color: colors.dangerText }]}>
                    Akun belum terhubung ke kelas atau server belum sinkron.
                  </Text>
                </View>
              )}

              {holiday ? (
                <View
                  style={[
                    styles.notice,
                    {
                      backgroundColor: colors.dangerSoft,
                      borderColor: isDark ? 'rgba(248, 113, 113, 0.35)' : '#fecaca',
                    },
                  ]}
                >
                  <AlertCircle size={15} color={colors.dangerText} />
                  <Text style={[styles.noticeHolidayText, { color: colors.dangerText }]}>
                    Hari ini libur ({holiday.name}); penilaian dinonaktifkan.
                  </Text>
                </View>
              ) : activePeriodId === null ? (
                <View
                  style={[
                    styles.notice,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: isDark ? 'rgba(85, 200, 255, 0.32)' : '#bfdbfe',
                    },
                  ]}
                >
                  <Clock size={15} color={colors.primary} />
                  <Text style={[styles.noticeInfoText, { color: colors.primary }]}>
                    Pengisian hanya dapat disimpan saat jam pelajaran sedang berlangsung.
                  </Text>
                </View>
              ) : !selectedPeriodRangeIds.includes(activePeriodId) ? (
                <View
                  style={[
                    styles.notice,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: isDark ? 'rgba(85, 200, 255, 0.32)' : '#bfdbfe',
                    },
                  ]}
                >
                  <Clock size={15} color={colors.primary} />
                  <Text style={[styles.noticeInfoText, { color: colors.primary }]}>
                    Pilih jam pelajaran yang sedang berlangsung untuk mengisi penilaian.
                  </Text>
                </View>
              ) : null}

              <View style={[styles.formStepHeader, styles.nextFormStep]}>
                <View style={[styles.stepNumber, { backgroundColor: colors.accentSoft }]}>
                  <Text style={[styles.stepNumberText, { color: colors.accentText }]}>03</Text>
                </View>
                <View>
                  <Text style={[styles.stepTitle, { color: colors.text }]}>Lengkapi penilaian</Text>
                  <Text style={[styles.stepSubtitle, { color: colors.textMuted }]}>Isi nilai atau catatan sesuai kehadiran</Text>
                </View>
              </View>

              {teacherPresent === true ? (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: colors.text }]}>Kriteria Penilaian (Wajib)</Text>
                  <View style={styles.ratingList}>
                    {ratingOptions.map((option) => {
                      const isSelected = rating === option.value;
                      return (
                        <TouchableOpacity
                          key={option.value}
                          activeOpacity={0.8}
                          onPress={() => setRating(option.value)}
                          style={[
                            styles.ratingCard,
                            isSelected
                              ? { backgroundColor: colors.primarySoft, borderColor: colors.primary }
                              : { backgroundColor: colors.inputBg, borderColor: colors.border },
                          ]}
                        >
                          <View style={styles.ratingLeft}>
                            <View
                              style={[
                                styles.ratingBadge,
                                isSelected
                                  ? { backgroundColor: colors.primarySolid }
                                  : { backgroundColor: colors.neutralSoft },
                              ]}
                            >
                              <Star size={12} color={isSelected ? '#ffffff' : colors.textMuted} fill={isSelected ? '#ffffff' : 'none'} />
                              <Text
                                style={[
                                  styles.ratingBadgeText,
                                  isSelected ? styles.ratingBadgeTextSelected : { color: colors.textSecondary },
                                ]}
                              >
                                {option.value}
                              </Text>
                            </View>
                            <View style={styles.ratingCopy}>
                              <Text style={[styles.ratingTitle, { color: isSelected ? colors.primary : colors.text }]}>
                                {option.label}
                              </Text>
                              <Text style={[styles.ratingDesc, { color: colors.textMuted }]}>{option.criteria}</Text>
                            </View>
                          </View>
                          {isSelected && (
                            <View style={styles.checkCircleBox}>
                              <CheckCircle2 size={18} color={colors.primary} />
                            </View>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : teacherPresent === false ? (
                <View
                  style={[
                    styles.notice,
                    {
                      backgroundColor: colors.primarySoft,
                      borderColor: isDark ? 'rgba(85, 200, 255, 0.32)' : '#bfdbfe',
                    },
                  ]}
                >
                  <AlertCircle size={15} color={colors.primary} />
                  <Text style={[styles.noticeInfoText, { color: colors.primary }]}>
                    {selectedReportedAbsence
                      ? 'Status tidak hadir sudah tercatat di Data Absensi dan tidak perlu dikirim ulang.'
                      : 'Nilai tidak perlu diisi. Catatan wajib menjelaskan ketidakhadiran guru.'}
                  </Text>
                </View>
              ) : null}

              {/* Catatan Tambahan */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={[styles.fieldLabel, { color: colors.text }]}>
                    {reportedAbsenceForSlot
                      ? 'Keterangan dari Data Absensi'
                      : `Catatan (${teacherPresent === false ? 'Wajib' : 'Opsional'})`}
                  </Text>
                  <Text style={[styles.charCount, { color: colors.textMuted }]}>{note.length}/500</Text>
                </View>
                <TextInput
                  value={reportedAbsenceForSlot
                    ? selectedReportedAbsence?.note ?? reportedAbsenceForSlot.note ?? ''
                    : note}
                  onChangeText={setNote}
                  editable={!reportedAbsenceForSlot}
                  placeholder={reportedAbsenceForSlot
                    ? 'Keterangan dari Data Absensi'
                    : teacherPresent === false
                    ? 'Jelaskan alasan atau keterangan guru tidak hadir...'
                    : 'Tambahkan catatan keterangan mengajar...'}
                  placeholderTextColor={colors.textMuted}
                  multiline
                  maxLength={500}
                  textAlignVertical="top"
                  style={[
                    styles.noteInput,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                      color: colors.text,
                    },
                  ]}
                />
              </View>

              {/* Submit Button */}
              <TouchableOpacity
                activeOpacity={0.85}
                disabled={!canSubmit}
                onPress={() => void submitRating()}
                style={[styles.submitButton, { backgroundColor: colors.primarySolid }, !canSubmit && styles.disabledButton]}
              >
                {saving ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <View style={styles.submitBtnContent}>
                    <CheckCircle2 size={17} color="#ffffff" style={{ marginRight: 8 }} />
                    <Text style={styles.submitButtonText}>
                      {reportedAbsenceForSlot ? 'Sudah dicatat di Data Absensi' : 'Simpan Penilaian'}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Riwayat Penilaian Hari Ini */}
        <View style={styles.savedSection}>
          <View style={styles.savedHeader}>
            <View style={styles.savedTitleRow}>
              <View style={[styles.savedIconCircle, { backgroundColor: colors.primarySoft }]}>
                <BookOpen size={15} color={colors.primary} />
              </View>
              <View>
                <Text style={[styles.savedTitle, { color: colors.text }]}>Penilaian Hari Ini</Text>
                <Text style={[styles.savedDate, { color: colors.textMuted }]}>{formattedDate}</Text>
              </View>
            </View>
            <View style={[styles.countBadge, { backgroundColor: colors.primarySoft }]}>
              <Text style={[styles.countBadgeText, { color: colors.primary }]}>{savedEntries.length} Tersimpan</Text>
            </View>
          </View>

          {savedEntries.length === 0 ? (
            <View style={[styles.emptySavedBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Clock size={24} color={colors.textMuted} style={{ marginBottom: 6 }} />
              <Text style={[styles.emptySavedText, { color: colors.textMuted }]}>
                Belum ada penilaian guru yang disimpan hari ini.
              </Text>
            </View>
          ) : (
            savedEntries.map((entry, index) => (
              <View
                key={entry.evaluation_id ?? entry.schedule_id ?? index}
                style={[styles.savedCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={styles.savedCardTop}>
                  <View style={[styles.timeTag, { backgroundColor: colors.primarySoft }]}>
                    <Clock size={11} color={colors.primary} style={{ marginRight: 4 }} />
                    <Text style={[styles.timeTagText, { color: colors.primary }]}>{entry.period} ({entry.start} - {entry.end})</Text>
                  </View>
                  <View
                    style={[
                      styles.presencePill,
                      { backgroundColor: entry.teacher_present ? colors.successSoft : colors.dangerSoft },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presencePillText,
                        { color: entry.teacher_present ? colors.successText : colors.dangerText },
                      ]}
                    >
                      {entry.teacher_present ? 'Hadir' : 'Tidak Hadir'}
                    </Text>
                  </View>
                </View>

                <Text style={[styles.savedSubject, { color: colors.text }]}>{entry.subject}</Text>
                <Text style={[styles.savedDetails, { color: colors.textMuted }]}>
                  {entry.teacher} • {entry.class}
                </Text>

                <View style={styles.savedCardFooter}>
                  <View
                    style={[
                      styles.ratingBadgeSm,
                      {
                        backgroundColor: colors.warningSoft,
                        borderColor: isDark ? 'rgba(251, 191, 36, 0.35)' : '#fef08a',
                      },
                    ]}
                  >
                    <Star size={11} color={colors.warning} fill={colors.warning} style={{ marginRight: 4 }} />
                    <Text style={[styles.ratingBadgeSmText, { color: colors.warningText }]}>
                      {entry.attendance_status_label || entry.rating_label || entry.rating || (entry.teacher_present === false ? 'Tidak dinilai' : '—')}
                    </Text>
                  </View>
                  {entry.note && (
                    <Text style={[styles.savedNote, { color: colors.textMuted }]} numberOfLines={1}>"{entry.note}"</Text>
                  )}
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>

      {/* Modern BottomSheet Modal - Menutupi Layar Sampai Paling Bawah (Menutup Floating Tab Bar) */}
      <Modal
        visible={picker !== null}
        transparent={true}
        animationType="fade"
        statusBarTranslucent={true}
        onRequestClose={() => setPicker(null)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          {/* Backdrop Touch to Close */}
          <Pressable style={styles.backdropPressable} onPress={() => setPicker(null)} />

          {/* Bottom Sheet Card yang Menempel Rapi di Ujung Bawah Layar */}
          <View
            style={[
              styles.bottomSheetCard,
              {
                backgroundColor: colors.surface,
                paddingBottom: Math.max(insets.bottom, 20) + 16,
              },
            ]}
          >
            {/* Grab Handle */}
            <View style={[styles.dragHandle, { backgroundColor: colors.border }]} />

            {/* Header Modal */}
            <View style={styles.sheetHeader}>
              <View style={styles.sheetHeaderLeft}>
                <View style={[styles.sheetIconBox, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
                  {pickerInfo.icon}
                </View>
                <View>
                  <Text style={[styles.sheetTitle, { color: colors.text }]}>{pickerInfo.title}</Text>
                  <Text style={[styles.sheetSubtitle, { color: colors.textMuted }]}>Pilih salah satu dari daftar berikut</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => setPicker(null)}
                style={[styles.sheetCloseBtn, { backgroundColor: colors.neutralSoft }]}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <X size={17} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Search Input jika opsi > 4 */}
            {pickerChoices.length > 4 && (
              <View style={[styles.sheetSearchContainer, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                <Search size={15} color={colors.textMuted} style={{ marginRight: 8 }} />
                <TextInput
                  value={pickerSearch}
                  onChangeText={setPickerSearch}
                  placeholder="Cari pilihan..."
                  placeholderTextColor={colors.textMuted}
                  style={[styles.sheetSearchInput, { color: colors.text }]}
                  autoCorrect={false}
                />
                {pickerSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setPickerSearch('')}>
                    <X size={15} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
              </View>
            )}

            {/* Choices List */}
            <ScrollView
              style={styles.sheetScrollView}
              contentContainerStyle={styles.sheetScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {filteredPickerChoices.map((choice) => {
                const isSelected =
                  (picker === 'major' && choice.label === major) ||
                  (picker === 'class' && choice.id === classId) ||
                  (picker === 'period' && choice.id === periodId) ||
                  (picker === 'subject' && choice.id === subjectId) ||
                  (picker === 'teacher' && choice.id === teacherId);

                return (
                  <TouchableOpacity
                    key={choice.id}
                    activeOpacity={0.7}
                    onPress={() => selectPickerChoice(choice)}
                    style={[
                      styles.choiceItem,
                      isSelected
                        ? { backgroundColor: colors.primarySoft, borderColor: colors.primary }
                        : { backgroundColor: colors.inputBg, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.choiceCopy}>
                      <Text
                        style={[
                          styles.choiceLabel,
                          { color: isSelected ? colors.primary : colors.text },
                          isSelected && { fontFamily: Typography.fontFamily.bold },
                        ]}
                      >
                        {choice.label}
                      </Text>
                      {choice.detail && (
                        <Text style={[styles.choiceDetail, { color: colors.textMuted }]}>{choice.detail}</Text>
                      )}
                    </View>
                    {isSelected && (
                      <CheckCircle2 size={18} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                );
              })}

              {/* Tampilan Kosong Ramah */}
              {filteredPickerChoices.length === 0 && (
                <View style={styles.emptySheetBox}>
                  <View style={[styles.emptyIconCircle, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
                    <AlertCircle size={26} color={colors.primary} />
                  </View>
                  <Text style={[styles.emptySheetTitle, { color: colors.text }]}>
                    {pickerSearch ? 'Tidak Ditemukan' : 'Data Belum Tersedia'}
                  </Text>
                  <Text style={[styles.emptySheetSub, { color: colors.textMuted }]}>
                    {pickerSearch
                      ? `Tidak ada pilihan yang cocok untuk "${pickerSearch}".`
                      : 'Data kelas/jadwal belum termuat dari server. Pastikan backend Laravel sudah berjalan.'}
                  </Text>
                  <View style={styles.emptyBtnRow}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={[styles.emptyRetryBtn, { backgroundColor: colors.primarySolid }]}
                      onPress={() => {
                        setPicker(null);
                        void fetchData(true);
                      }}
                    >
                      <RefreshCw size={13} color="#ffffff" style={{ marginRight: 6 }} />
                      <Text style={styles.emptyRetryBtnText}>Muat Ulang</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={[styles.emptyCancelBtn, { backgroundColor: colors.neutralSoft }]}
                      onPress={() => setPicker(null)}
                    >
                      <Text style={[styles.emptyCancelBtnText, { color: colors.textMuted }]}>Tutup</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screenRoot: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: Spacing.xl,
    paddingTop: 10,
    paddingBottom: 110,
  },
  header: {
    marginBottom: 16,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff7ed',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#fed7aa',
  },
  categoryDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#f97316',
    marginRight: 6,
  },
  categoryText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 9.5,
    letterSpacing: 1.1,
    color: '#c2410c',
  },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f7ff',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  datePillText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 11,
    color: '#475569',
  },
  headerTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: Typography.titleScreen.fontSize,
    lineHeight: Typography.titleScreen.lineHeight,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: Typography.caption.fontSize,
    color: '#64748b',
    marginTop: 2,
    lineHeight: 18,
  },
  formCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dce8f6',
    borderRadius: 24,
    padding: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 3,
  },
  loadingContainer: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 13,
    color: '#64748b',
    marginTop: 10,
  },
  formStepHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 15 },
  nextFormStep: { marginTop: 6 },
  stepNumber: { width: 34, height: 34, borderRadius: 12, backgroundColor: '#fff0e4', alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { color: '#c2410c', fontFamily: Typography.fontFamily.bold, fontSize: 11 },
  stepTitle: { color: '#0f172a', fontFamily: Typography.fontFamily.bold, fontSize: 13 },
  stepSubtitle: { color: '#64748b', fontFamily: Typography.fontFamily.medium, fontSize: 10, marginTop: 2 },
  fieldGroup: {
    marginBottom: 13,
  },
  fieldLabel: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
    marginBottom: 6,
  },
  selectField: {
    minHeight: 48,
    borderWidth: 1.2,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  selectFieldFilled: {
    backgroundColor: '#ffffff',
    borderColor: '#0056b3',
  },
  disabledField: {
    opacity: 0.55,
    backgroundColor: '#f1f5f9',
  },
  fieldIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  fieldIconBoxFilled: {
    backgroundColor: '#eff6ff',
  },
  fieldTextBox: {
    flex: 1,
  },
  selectText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 13.5,
  },
  selectTextFilled: {
    color: '#0f172a',
    fontFamily: Typography.fontFamily.semiBold,
  },
  selectTextPlaceholder: {
    color: '#94a3b8',
  },
  presenceRow: {
    flexDirection: 'row',
    gap: 10,
  },
  presenceBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.2,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  presenceBtnDefault: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  presenceBtnHadirActive: {
    backgroundColor: '#f0fdf4',
    borderColor: '#16a34a',
  },
  presenceBtnKosongActive: {
    backgroundColor: '#fef2f2',
    borderColor: '#dc2626',
  },
  presenceIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#e2e8f0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presenceIconCircleHadir: {
    backgroundColor: '#dcfce7',
  },
  presenceIconCircleKosong: {
    backgroundColor: '#fee2e2',
  },
  presenceBtnText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12.5,
    flex: 1,
  },
  presenceTextDefault: {
    color: '#64748b',
  },
  presenceTextHadir: {
    color: '#15803d',
    fontFamily: Typography.fontFamily.bold,
  },
  presenceTextKosong: {
    color: '#b91c1c',
    fontFamily: Typography.fontFamily.bold,
  },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    padding: 10,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  alertBannerText: {
    flex: 1,
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11,
    color: '#dc2626',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    padding: 10,
    marginBottom: 14,
    borderWidth: 1,
  },
  noticeHoliday: {
    backgroundColor: '#fef2f2',
    borderColor: '#fecaca',
  },
  noticeHolidayText: {
    flex: 1,
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11.5,
    color: '#b91c1c',
  },
  noticeInfo: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  noticeInfoText: {
    flex: 1,
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11.5,
    color: '#0056b3',
  },
  ratingList: {
    gap: 8,
  },
  ratingCard: {
    borderWidth: 1.2,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratingCardDefault: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
  },
  ratingCardSelected: {
    backgroundColor: '#eaf3ff',
    borderColor: '#0056b3',
  },
  ratingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 7,
    gap: 4,
    marginRight: 10,
  },
  ratingBadgeDefault: {
    backgroundColor: '#e2e8f0',
  },
  ratingBadgeSelected: {
    backgroundColor: '#0056b3',
  },
  ratingBadgeText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 11.5,
  },
  ratingBadgeTextDefault: {
    color: '#475569',
  },
  ratingBadgeTextSelected: {
    color: '#ffffff',
  },
  ratingCopy: {
    flex: 1,
  },
  ratingTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
    color: '#0f172a',
  },
  ratingTitleSelected: {
    color: '#0056b3',
  },
  ratingDesc: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 11,
    color: '#64748b',
    marginTop: 1.5,
  },
  checkCircleBox: {
    marginLeft: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  charCount: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 11,
    color: '#94a3b8',
  },
  noteInput: {
    minHeight: 68,
    borderWidth: 1.2,
    borderRadius: 12,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    padding: 10,
    fontFamily: Typography.fontFamily.regular,
    fontSize: 12.5,
    color: '#0f172a',
  },
  submitButton: {
    height: 52,
    borderRadius: 16,
    backgroundColor: '#0056b3',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
    shadowColor: '#0056b3',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  submitBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#ffffff',
    fontFamily: Typography.fontFamily.bold,
    fontSize: 14,
  },
  disabledButton: {
    opacity: 0.45,
    elevation: 0,
  },
  savedSection: {
    marginTop: 22,
  },
  savedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  savedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savedIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 14.5,
  },
  savedDate: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 1,
  },
  countBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 10,
  },
  countBadgeText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 10.5,
    color: '#0056b3',
  },
  emptySavedBox: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    padding: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySavedText: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 12,
    color: '#94a3b8',
    textAlign: 'center',
  },
  savedCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 14,
    padding: 13,
    marginBottom: 9,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  savedCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 7,
  },
  timeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  timeTagText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 10.5,
    color: '#0056b3',
  },
  presencePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  pillHadir: {
    backgroundColor: '#f0fdf4',
  },
  pillKosong: {
    backgroundColor: '#fef2f2',
  },
  presencePillText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 10,
  },
  pillTextHadir: {
    color: '#16a34a',
  },
  pillTextKosong: {
    color: '#dc2626',
  },
  savedSubject: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13.5,
    color: '#0f172a',
  },
  savedDetails: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11.5,
    color: '#64748b',
    marginTop: 2,
  },
  savedCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  ratingBadgeSm: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fefce8',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#fef08a',
  },
  ratingBadgeSmText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 10.5,
    color: '#854d0e',
  },
  savedNote: {
    flex: 1,
    marginLeft: 10,
    fontFamily: Typography.fontFamily.regular,
    fontSize: 10.5,
    color: '#64748b',
    fontStyle: 'italic',
    textAlign: 'right',
  },

  // Modal BottomSheet Styling Flush ke Ujung Bawah Layar
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'flex-end',
    margin: 0,
    padding: 0,
  },
  backdropPressable: {
    ...StyleSheet.absoluteFill,
  },
  bottomSheetCard: {
    width: '100%',
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    paddingHorizontal: 20,
    paddingTop: 8,
    maxHeight: '84%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 32, // Lebih tinggi dari tab bar (elevation 12)
  },
  dragHandle: {
    width: 42,
    height: 4.5,
    borderRadius: 3,
    backgroundColor: '#cbd5e1',
    alignSelf: 'center',
    marginBottom: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  sheetIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  sheetTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 16,
    color: '#0f172a',
  },
  sheetSubtitle: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSearchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 11,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 10,
  },
  sheetSearchInput: {
    flex: 1,
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12.5,
    color: '#0f172a',
  },
  sheetScrollView: {
    maxHeight: 360,
  },
  sheetScrollContent: {
    paddingBottom: 8,
  },
  choiceItem: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
    backgroundColor: '#ffffff',
  },
  choiceItemDefault: {
    backgroundColor: '#ffffff',
    borderColor: '#f1f5f9',
  },
  choiceItemSelected: {
    backgroundColor: '#eff6ff',
    borderColor: '#0056b3',
  },
  choiceCopy: {
    flex: 1,
  },
  choiceLabel: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 13,
    color: '#0f172a',
  },
  choiceLabelSelected: {
    color: '#0056b3',
    fontFamily: Typography.fontFamily.bold,
  },
  choiceDetail: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 10.5,
    color: '#64748b',
    marginTop: 1.5,
  },
  emptySheetBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    paddingHorizontal: 14,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#eff6ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#dbeafe',
  },
  emptySheetTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 15,
    color: '#0f172a',
    marginBottom: 4,
  },
  emptySheetSub: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 11.5,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 17,
    marginBottom: 16,
  },
  emptyBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  emptyRetryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0056b3',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  emptyRetryBtnText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 12,
    color: '#ffffff',
  },
  emptyCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  emptyCancelBtnText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 12,
    color: '#64748b',
  },
});
