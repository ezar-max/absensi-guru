import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar, Clock, User, MessageSquare, FileText, Pencil, X, Save } from 'lucide-react-native';
import { useTheme } from '../../src/context/ThemeContext';
import { Radius, Spacing, Typography } from '../../src/constants/theme';
import { StatusChip, StatusType } from '../../src/components/StatusChip';
import { EmptyState } from '../../src/components/EmptyState';
import { SkeletonCard } from '../../src/components/Skeleton';
import { api, getErrorMessage } from '../../src/services/api';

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
  created_at?: string | null;
  updated_at?: string | null;
  updated_by?: string | null;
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
  const [selectedItem, setSelectedItem] = useState<HistoryItem | null>(null);
  const [editingNote, setEditingNote] = useState<boolean>(false);
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [savingNote, setSavingNote] = useState<boolean>(false);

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

  const openDetails = (item: HistoryItem, edit = false) => {
    setSelectedItem(item);
    setNoteDraft(item.note ?? '');
    setEditingNote(edit);
  };

  const saveNote = async () => {
    if (!selectedItem || selectedItem.type === 'penilaian') return;

    setSavingNote(true);
    try {
      const response = await api.patch(`/attendance/${selectedItem.id}`, {
        note: noteDraft.trim() || null,
      });
      const updated = response.data.data;
      const updateItem = (item: HistoryItem) => item.id === selectedItem.id && item.type !== 'penilaian'
        ? { ...item, note: updated.note, updated_at: updated.updated_at, updated_by: updated.updated_by }
        : item;

      setItems((current) => current.map(updateItem));
      setSelectedItem((current) => current ? updateItem(current) : current);
      setEditingNote(false);
    } catch (error) {
      Alert.alert('Gagal menyimpan', getErrorMessage(error));
    } finally {
      setSavingNote(false);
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

                        <View style={styles.cardActions}>
                          <TouchableOpacity
                            onPress={() => openDetails(item)}
                            style={[styles.cardAction, { borderColor: colors.border }]}
                            accessibilityRole="button"
                            accessibilityLabel="Lihat detail riwayat"
                          >
                            <FileText size={14} color={colors.primary} />
                            <Text style={[styles.cardActionText, { color: colors.primary }]}>Detail</Text>
                          </TouchableOpacity>
                          {item.type !== 'penilaian' && (
                            <TouchableOpacity
                              onPress={() => openDetails(item, true)}
                              style={[styles.cardAction, { borderColor: colors.border }]}
                              accessibilityRole="button"
                              accessibilityLabel="Edit catatan riwayat"
                            >
                              <Pencil size={14} color={colors.textSecondary} />
                              <Text style={[styles.cardActionText, { color: colors.textSecondary }]}>Edit catatan</Text>
                            </TouchableOpacity>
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

      <Modal
        visible={selectedItem !== null}
        transparent
        animationType="slide"
        onRequestClose={() => {
          setSelectedItem(null);
          setEditingNote(false);
        }}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View style={[styles.detailSheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.detailHeader}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.detailTitle, { color: colors.text }]}>
                  {editingNote ? 'Edit Catatan Riwayat' : 'Detail Riwayat'}
                </Text>
                <Text style={[styles.detailSubtitle, { color: colors.textMuted }]}>
                  {selectedItem ? formatDateHeader(selectedItem.date) : ''}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setSelectedItem(null);
                  setEditingNote(false);
                }}
                style={[styles.closeButton, { backgroundColor: colors.inputBg }]}
                accessibilityRole="button"
                accessibilityLabel="Tutup detail"
              >
                <X size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            {selectedItem && (
              <>
                <View style={styles.detailRows}>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Kelas</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedItem.class}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Mata pelajaran</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedItem.subject}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Guru</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedItem.teacher}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Jadwal</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {selectedItem.period} · {selectedItem.start}–{selectedItem.end}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>
                      {selectedItem.type === 'penilaian' ? 'Penilaian' : 'Status'}
                    </Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>
                      {selectedItem.type === 'penilaian'
                        ? (selectedItem.teacher_present === false ? 'Guru tidak hadir' : selectedItem.rating_label || '—')
                        : selectedItem.status}
                    </Text>
                  </View>
                  {selectedItem.type !== 'penilaian' && (
                    <>
                      <View style={styles.detailRow}>
                        <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Waktu tiba</Text>
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {selectedItem.arrived_at ? `${selectedItem.arrived_at.substring(0, 5)} WIB` : '—'}
                        </Text>
                      </View>
                      <View style={styles.detailRow}>
                        <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Keterlambatan</Text>
                        <Text style={[styles.detailValue, { color: colors.text }]}>
                          {selectedItem.late_minutes ? `${selectedItem.late_minutes} menit` : 'Tidak terlambat'}
                        </Text>
                      </View>
                    </>
                  )}
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Dicatat oleh</Text>
                    <Text style={[styles.detailValue, { color: colors.text }]}>{selectedItem.recorded_by || '—'}</Text>
                  </View>
                  {selectedItem.updated_by && (
                    <View style={styles.detailRow}>
                      <Text style={[styles.detailLabel, { color: colors.textMuted }]}>Terakhir diubah oleh</Text>
                      <Text style={[styles.detailValue, { color: colors.text }]}>{selectedItem.updated_by}</Text>
                    </View>
                  )}
                </View>

                <Text style={[styles.noteLabel, { color: colors.text }]}>Catatan</Text>
                {editingNote ? (
                  <TextInput
                    value={noteDraft}
                    onChangeText={setNoteDraft}
                    placeholder="Tambahkan catatan..."
                    placeholderTextColor={colors.textMuted}
                    multiline
                    maxLength={500}
                    textAlignVertical="top"
                    style={[
                      styles.noteInput,
                      { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text },
                    ]}
                  />
                ) : (
                  <Text style={[styles.detailNote, { color: colors.textSecondary, backgroundColor: colors.inputBg }]}>
                    {selectedItem.note || 'Tidak ada catatan.'}
                  </Text>
                )}

                {editingNote ? (
                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingNote(false);
                        setNoteDraft(selectedItem.note ?? '');
                      }}
                      style={[styles.modalButton, { borderColor: colors.border }]}
                      disabled={savingNote}
                    >
                      <Text style={[styles.modalButtonText, { color: colors.textSecondary }]}>Batal</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={saveNote}
                      style={[styles.modalButton, styles.saveButton, { backgroundColor: colors.primary }]}
                      disabled={savingNote}
                    >
                      {savingNote ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <>
                          <Save size={15} color="#ffffff" />
                          <Text style={[styles.modalButtonText, { color: '#ffffff' }]}>Simpan</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : selectedItem.type !== 'penilaian' ? (
                  <TouchableOpacity
                    onPress={() => {
                      setNoteDraft(selectedItem.note ?? '');
                      setEditingNote(true);
                    }}
                    style={[styles.editDetailButton, { backgroundColor: colors.primary }]}
                  >
                    <Pencil size={15} color="#ffffff" />
                    <Text style={styles.editDetailButtonText}>Edit catatan</Text>
                  </TouchableOpacity>
                ) : null}
              </>
            )}
          </View>
        </View>
      </Modal>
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
    fontSize: Typography.titleScreen.fontSize,
    lineHeight: Typography.titleScreen.lineHeight,
    color: '#0f172a',
  },
  headerSubtitle: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: Typography.caption.fontSize,
    lineHeight: Typography.caption.lineHeight,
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
  cardActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  cardAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  cardActionText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 11,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  detailSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
    maxHeight: '88%',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 18,
  },
  detailTitle: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 18,
  },
  detailSubtitle: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    marginTop: 3,
  },
  closeButton: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  detailRows: {
    gap: 11,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  detailLabel: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: 12,
    flex: 1,
  },
  detailValue: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 12,
    flex: 1.3,
    textAlign: 'right',
  },
  noteLabel: {
    fontFamily: Typography.fontFamily.bold,
    fontSize: 13,
    marginTop: 18,
    marginBottom: 7,
  },
  detailNote: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    borderRadius: 12,
    padding: 12,
    overflow: 'hidden',
  },
  noteInput: {
    minHeight: 100,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontFamily: Typography.fontFamily.regular,
    fontSize: 13,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 16,
  },
  modalButton: {
    minWidth: 88,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 7,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  saveButton: {
    borderWidth: 0,
  },
  modalButtonText: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 13,
  },
  editDetailButton: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
    borderRadius: 12,
    marginTop: 16,
  },
  editDetailButtonText: {
    color: '#ffffff',
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 13,
  },
});
