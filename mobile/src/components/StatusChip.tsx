import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Check, Clock, X, Info, AlertTriangle, CircleDashed } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { Radius, Typography } from '../constants/theme';

export type StatusType =
  | 'hadir'
  | 'terlambat'
  | 'kosong'
  | 'izin'
  | 'sakit'
  | 'dinas'
  | 'belum_mulai'
  | 'belum_diabsen';

interface StatusChipProps {
  status: StatusType;
  lateMinutes?: number;
}

export const StatusChip: React.FC<StatusChipProps> = ({ status, lateMinutes = 0 }) => {
  const { colors, isDark } = useTheme();

  const statusConfig = (() => {
    switch (status) {
      case 'hadir':
        return {
          label: 'Hadir Tepat Waktu',
          Icon: Check,
          textColor: isDark ? '#6ee7b7' : '#059669',
          bgColor: isDark ? 'rgba(16, 185, 129, 0.16)' : '#ecfdf5',
          borderColor: isDark ? 'rgba(52, 211, 153, 0.35)' : '#a7f3d0',
        };
      case 'terlambat':
        return {
          label: lateMinutes > 0 ? `Terlambat +${lateMinutes}m` : 'Terlambat',
          Icon: Clock,
          textColor: isDark ? '#fcd34d' : '#d97706',
          bgColor: isDark ? 'rgba(245, 158, 11, 0.16)' : '#fffbeb',
          borderColor: isDark ? 'rgba(251, 191, 36, 0.35)' : '#fde68a',
        };
      case 'kosong':
        return {
          label: 'Guru Kosong',
          Icon: X,
          textColor: isDark ? '#fca5a5' : '#dc2626',
          bgColor: isDark ? 'rgba(239, 68, 68, 0.16)' : '#fef2f2',
          borderColor: isDark ? 'rgba(248, 113, 113, 0.35)' : '#fecaca',
        };
      case 'izin':
        return {
          label: 'Izin',
          Icon: Info,
          textColor: isDark ? '#7dd3fc' : '#0056b3',
          bgColor: isDark ? 'rgba(56, 189, 248, 0.16)' : '#eaf3ff',
          borderColor: isDark ? 'rgba(125, 211, 252, 0.35)' : '#bfdbfe',
        };
      case 'sakit':
        return {
          label: 'Sakit',
          Icon: Info,
          textColor: isDark ? '#67e8f9' : '#0e7490',
          bgColor: isDark ? 'rgba(6, 182, 212, 0.16)' : '#ecfeff',
          borderColor: isDark ? 'rgba(103, 232, 249, 0.35)' : '#a5f3fc',
        };
      case 'dinas':
        return {
          label: 'Tugas Dinas',
          Icon: Info,
          textColor: isDark ? '#93c5fd' : '#0284c7',
          bgColor: isDark ? 'rgba(59, 130, 246, 0.16)' : '#f0f9ff',
          borderColor: isDark ? 'rgba(147, 197, 253, 0.35)' : '#bae6fd',
        };
      case 'belum_diabsen':
        return {
          label: 'Belum Diabsen',
          Icon: AlertTriangle,
          textColor: isDark ? '#fdba74' : '#ea580c',
          bgColor: isDark ? 'rgba(249, 115, 22, 0.16)' : '#fff7ed',
          borderColor: isDark ? 'rgba(253, 186, 116, 0.35)' : '#fed7aa',
        };
      case 'belum_mulai':
      default:
        return {
          label: 'Belum Mulai',
          Icon: CircleDashed,
          textColor: colors.textMuted,
          bgColor: colors.neutralSoft,
          borderColor: colors.border,
        };
    }
  })();

  const { label, Icon, textColor, bgColor, borderColor } = statusConfig;

  return (
    <View style={[styles.container, { backgroundColor: bgColor, borderColor }]}>
      <Icon size={12} color={textColor} strokeWidth={2.3} style={styles.icon} />
      <Text style={[styles.text, { color: textColor }]}>{label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 4.5,
    borderRadius: Radius.chip,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  icon: {
    marginRight: 4,
  },
  text: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 11,
  },
});
