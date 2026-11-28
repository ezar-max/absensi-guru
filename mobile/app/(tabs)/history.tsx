import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar, Clock, User, MessageSquare } from 'lucide-react-native';
import { useTheme } from '../../src/context/ThemeContext';
import { Radius, Spacing, Typography } from '../../src/constants/theme';
import { StatusChip, StatusType } from '../../src/components/StatusChip';
import { EmptyState } from '../../src/components/EmptyState';
import { SkeletonCard } from '../../src/components/Skeleton';
import { api } from '../../src/services/api';

interface HistoryItem {
  id: number;
  date: string;
  type?: 'penilaian';
  status?: StatusType;
  rating_label?: string;
  teacher_present?: boolean | null;
  arrived_at?: string | null;
  late_minutes?: number;
  note: string | null;
  class: string;
  period: string;
  start: string;
  end: string;
  subject: string;
  teacher: string;
  recorded_by: string;
}

export default function HistoryScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [items, setItems] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);
  const [lastPage, setLastPage] = useState<number>(1);

  // Filter chips: 'all' | 'terlambat' | 'kosong'
  const [activeFilter, setActiveFilter] = useState<'all' | 'terlambat' | 'kosong'>('all');

  const fetchHistory = async (pageNumber = 1, filter = activeFilter, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    if (pageNumber > 1) setLoadingMore(true);

    try {
      let url = `/attendance/history?page=${pageNumber}`;
      if (filter !== 'all') {
        url += `&status=${filter}`;
      }

      const res = await api.get(url);
      const { data, last_page } = res.data;
      let combinedData = data;
      let combinedLastPage = last_page;

      if (filter === 'all' || filter === 'kosong') {
        const ratingFilter = filter === 'kosong' ? '&teacher_present=0' : '';
        const ratingRes = await api.get(`/teacher-ratings/history?page=${pageNumber}${ratingFilter}`);
        combinedData = [...data, ...ratingRes.data.data].sort((a: HistoryItem, b: HistoryItem) => {
          const dateCompare = b.date.localeCompare(a.date);
          return dateCompare !== 0 ? dateCompare : b.id - a.id;
        });
        combinedLastPage = Math.max(last_page, ratingRes.data.last_page);
      }

      if (pageNumber === 1) {
        setItems(combinedData);
      } else {
        setItems((prev) => [...prev, ...combinedData]);
      }

      setPage(pageNumber);
      setLastPage(combinedLastPage);
    } catch (e) {
      console.warn('Gagal mengambil data riwayat:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchHistory(1, activeFilter);
  }, [activeFilter]);

  const handleFilterChange = (filter: 'all' | 'terlambat' | 'kosong') => {
    setActiveFilter(filter);
    setLoading(true);
  };

  const handleLoadMore = () => {
    if (!loadingMore && page < lastPage) {
      fetchHistory(page + 1, activeFilter);
    }
  };

  const formatDateHeader = (dateStr: string) => {
    const d = new Date(dateStr);
    const hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const bulan = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
    ];
    return `${hari[d.getDay()]}, ${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header Elegan */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Riwayat Absensi</Text>
        <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
          Catatan kehadiran guru kelas Anda dari hari ke hari
        </Text>

        {/* Filter Chips */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            onPress={() => handleFilterChange('all')}
            style={[
              styles.filterChip,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
              activeFilter === 'all' && { backgroundColor: colors.primarySolid, borderColor: colors.primarySolid },
            ]}
          >
            <Text style={[styles.filterText, { color: colors.textMuted }, activeFilter === 'all' && styles.filterTextActive]}>
              Semua
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleFilterChange('terlambat')}
            style={[
              styles.filterChip,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
              activeFilter === 'terlambat' && styles.filterChipActiveWarning,
            ]}
          >
            <Text style={[styles.filterText, { color: colors.textMuted }, activeFilter === 'terlambat' && styles.filterTextActive]}>
              Terlambat
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleFilterChange('kosong')}
            style={[
              styles.filterChip,
              { backgroundColor: colors.inputBg, borderColor: colors.border },
              activeFilter === 'kosong' && styles.filterChipActiveDanger,
            ]}
          >
            <Text style={[styles.filterText, { color: colors.textMuted }, activeFilter === 'kosong' && styles.filterTextActive]}>
              Guru Kosong
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* List Content */}
      <View style={styles.body}>
        {loading ? (
          <View style={{ padding: Spacing.lg }}>
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : items.length === 0 ? (
          <EmptyState
            title="Belum Ada Riwayat"
            message="Belum ada catatan absensi yang sesuai dengan filter ini."
          />
        ) : (
          <FlatList
            data={items}
            keyExtractor={(item) => `${item.type === 'penilaian' ? 'penilaian' : 'absensi'}-${item.id}`}
            contentContainerStyle={[styles.listContent, { paddingBottom: 96 + insets.bottom }]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => fetchHistory(1, activeFilter, true)}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
            onEndReached={handleLoadMore}
            onEndReachedThreshold={0.3}
            ListFooterComponent={
              loadingMore ? (
                <View style={{ paddingVertical: 16 }}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : undefined
            }
            renderItem={({ item, index }) => {
              const prevItem = items[index - 1];
              const showDateHeader = !prevItem || prevItem.date !== item.date;

              return (
                <View>
                  {showDateHeader && (
                    <View style={[styles.dateHeaderRow, { backgroundColor: colors.primarySoft }]}>
                      <Calendar size={13} color={colors.primary} style={{ marginRight: 6 }} />
                      <Text style={[styles.dateHeaderText, { color: colors.primary }]}>
                        {formatDateHeader(item.date)}
                      </Text>
                    </View>
                  )}

                  <View style={styles.historyRow}>
                    <View style={styles.timelineColumn}>
                      <Text style={[styles.timelineTime, { color: colors.primary }]}>{item.start}</Text>
                      <View
                        style={[
                          styles.timelineDot,
                          {
                            backgroundColor: colors.accent,
                            borderColor: colors.accentSoft,
                          },
                        ]}
                      />
                      <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />
                    </View>
                    <View style={[styles.historyCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                      <View style={styles.cardInner}>
                        <View style={styles.cardHeaderRow}>
                          <View style={[styles.timeTag, { backgroundColor: colors.primarySoft }]}>
                            <Clock size={11} color={colors.primary} style={{ marginRight: 4 }} />
                            <Text style={[styles.timeTagText, { color: colors.primary }]}>
                              {item.end} · {item.period}
                            </Text>
                          </View>
                          {item.type === 'penilaian' ? (
                            <View style={[styles.ratingTag, { backgroundColor: colors.accentSoft, borderColor: isDark ? 'rgba(251, 146, 60, 0.35)' : '#fed7aa' }]}>
                              <Text style={[styles.ratingTagText, { color: colors.accentText }]}>
                                {item.teacher_present === false ? 'Tidak hadir' : item.rating_label}
                              </Text>
                            </View>
                          ) : (
                            <StatusChip status={item.status as StatusType} lateMinutes={item.late_minutes ?? 0} />
                          )}
                        </View>

                        <Text style={[styles.subjectText, { color: colors.text }]}>{item.subject}</Text>

                        <View style={styles.teacherRow}>
                          <User size={13} color={colors.textMuted} style={{ marginRight: 5 }} />
                          <Text style={[styles.teacherText, { color: colors.textSecondary }]}>{item.teacher}</Text>
                        </View>

                        {item.note && (
                          <View style={[styles.noteBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                            <MessageSquare size={12} color={colors.textMuted} style={{ marginRight: 5, marginTop: 2 }} />
                            <Text style={[styles.noteText, { color: colors.textMuted }]}>"{item.note}"</Text>
                          </View>
                        )}

                        <View style={[styles.cardFooter, { borderTopColor: colors.borderSubtle }]}>
                          <Text style={[styles.footerRecorded, { color: colors.textMuted }]}>
                            Dicatat oleh: <Text style={{ fontFamily: Typography.fontFamily.semiBold }}>{item.recorded_by}</Text>
                          </Text>
                          {item.arrived_at && (
                            <Text style={[styles.footerArrived, { color: colors.success }]}>
                              Tiba: {item.arrived_at.substring(0, 5)} WIB
                            </Text>
                          )}
                        </View>
                      </View>
                    </View>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 12,
    elevation: 3,
  },
  headerTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 20,
    color: '#0f172a',
  },
  headerSubtitle: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#f1f5f9',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  filterChipActive: {
    backgroundColor: '#0056b3',
    borderColor: '#0056b3',
  },
  filterChipActiveWarning: {
    backgroundColor: '#d97706',
    borderColor: '#d97706',
  },
  filterChipActiveDanger: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  filterText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    color: '#64748b',
  },
  filterTextActive: {
    fontFamily: Typography.fontFamily.bold,
    color: '#ffffff',
  },
  body: {
    flex: 1,
  },
  listContent: {
    padding: Spacing.lg,
    paddingBottom: 92,
  },
  dateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    marginTop: 8,
    marginBottom: 10,
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: '#eaf3ff',
  },
  dateHeaderText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
    color: '#0056b3',
    letterSpacing: 0.2,
  },
  historyCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    marginBottom: 0,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1.5,
    overflow: 'hidden',
    position: 'relative',
  },
  cardInner: {
    padding: 14,
  },
  historyRow: { flexDirection: 'row', alignItems: 'stretch', marginBottom: 12 },
  timelineColumn: { width: 42, alignItems: 'center', paddingTop: 15 },
  timelineTime: { color: '#0056b3', fontFamily: Typography.fontFamily.bold, fontSize: 10 },
  timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#f97316', marginTop: 8, borderWidth: 2, borderColor: '#ffedd5' },
  timelineLine: { width: 2, flex: 1, minHeight: 18, backgroundColor: '#cfe3fb', marginTop: 5, borderRadius: 1 },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  timeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eaf3ff',
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  timeTagText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11,
    color: '#0056b3',
  },
  ratingTag: {
    backgroundColor: '#fff7ed',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fed7aa',
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  ratingTagText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 11,
    color: '#c2410c',
  },
  subjectText: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 15,
    color: '#0f172a',
    marginBottom: 4,
  },
  teacherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  teacherText: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 13,
    color: '#475569',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#f8fafc',
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 8,
  },
  noteText: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 11,
    color: '#64748b',
    fontStyle: 'italic',
    flex: 1,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
  },
  footerRecorded: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 11,
    color: '#94a3b8',
  },
  footerArrived: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 11,
    color: '#059669',
  },
});
