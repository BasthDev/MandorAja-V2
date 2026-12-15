import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { TextInput as PaperInput } from 'react-native-paper';
import GradientHeader from '../../../components/GradientHeader';
import { Colors } from '../../../lib/theme';
import {
  PROJECT_STATUS_LABEL,
  type DailyLog,
  type Project,
  type RabItemInput,
} from '../../../lib/types';
import {
  claimProjectForSurvey,
  fetchDailyLogs,
  fetchProjectById,
  fetchUnits,
  getSignedPhotoUrls,
  submitDailyLog,
  submitProjectRab,
  updateProjectStatus,
  type UnitOption,
} from '../../../lib/api';

function formatRupiah(num: number): string {
  return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

const RAB_DIVISIONS = [
  'Persiapan',
  'Tanah & Pondasi',
  'Struktur',
  'Dinding & Plester',
  'Lantai & Keramik',
  'Atap & Plafon',
  'Pengecatan',
  'MEP',
];

export default function MandorProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [project, setProject] = React.useState<Project | null>(null);
  const [photoUrls, setPhotoUrls] = React.useState<string[]>([]);
  const [logs, setLogs] = React.useState<DailyLog[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  // RAB Builder state
  const [units, setUnits] = React.useState<UnitOption[]>([]);
  const [rabItems, setRabItems] = React.useState<RabItemInput[]>([
    { description: '', volume: 1, unit: 'm2', unitPrice: 0 },
  ]);

  // Daily Log state
  const [logNotes, setLogNotes] = React.useState('');
  const [progressPercent, setProgressPercent] = React.useState('50');
  const [logPhotos, setLogPhotos] = React.useState<string[]>([]);

  const loadData = React.useCallback(async () => {
    if (!id) return;
    try {
      const p = await fetchProjectById(id);
      setProject(p);
      if (p?.photoPaths?.length) {
        const urls = await getSignedPhotoUrls(p.photoPaths);
        setPhotoUrls(urls);
      }
      const [daily, unitList] = await Promise.all([fetchDailyLogs(id), fetchUnits()]);
      setLogs(daily);
      setUnits(unitList);
    } catch (e) {
      Alert.alert('Error', e instanceof Error ? e.message : 'Gagal memuat proyek');
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleClaimSurvey = async () => {
    if (!project) return;
    setSubmitting(true);
    try {
      await claimProjectForSurvey(project.id);
      Alert.alert('Berhasil', 'Proyek berhasil diklaim untuk survei & penyusunan RAB.');
      await loadData();
    } catch (e) {
      Alert.alert('Gagal', e instanceof Error ? e.message : 'Terjadi kesalahan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddRabRow = () => {
    setRabItems((prev) => [...prev, { description: '', volume: 1, unit: 'm2', unitPrice: 0 }]);
  };

  const handleRemoveRabRow = (index: number) => {
    setRabItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateRabRow = (index: number, patch: Partial<RabItemInput>) => {
    setRabItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  const handleSubmitRab = async () => {
    if (!project) return;
    const valid = rabItems.filter((r) => r.description.trim() && r.volume > 0 && r.unitPrice > 0);
    if (valid.length === 0) {
      Alert.alert('Validasi', 'Isi minimal satu item RAB dengan lengkap.');
      return;
    }
    setSubmitting(true);
    try {
      await submitProjectRab(project.id, valid);
      Alert.alert('RAB Terkirim', 'RAB berhasil dikirim ke Client untuk ditinjau.');
      await loadData();
    } catch (e) {
      Alert.alert('Gagal', e instanceof Error ? e.message : 'Gagal mengirim RAB');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePickLogPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.7,
    });
    if (!res.canceled) {
      setLogPhotos((prev) => [...prev, ...res.assets.map((a) => a.uri)]);
    }
  };

  const handleSubmitLog = async () => {
    if (!project) return;
    const pct = Math.min(100, Math.max(0, Number(progressPercent) || 0));
    if (!logNotes.trim()) {
      Alert.alert('Validasi', 'Catatan progres lapangan wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await submitDailyLog({
        projectId: project.id,
        notes: logNotes,
        progressPercent: pct,
        photoUris: logPhotos,
      });
      setLogNotes('');
      setLogPhotos([]);
      Alert.alert('Terkirim', 'Laporan progres harian berhasil disimpan.');
      await loadData();
    } catch (e) {
      Alert.alert('Gagal', e instanceof Error ? e.message : 'Gagal menyimpan laporan');
    } finally {
      setSubmitting(false);
    }
  };

  const handleMarkCompleted = async () => {
    if (!project) return;
    Alert.alert('Selesaikan Proyek?', 'Proyek akan ditandai selesai dan masa garansi dimulai.', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Selesaikan',
        onPress: async () => {
          setSubmitting(true);
          try {
            await updateProjectStatus(project.id, 'completed');
            await loadData();
          } catch (e) {
            Alert.alert('Gagal', e instanceof Error ? e.message : 'Gagal menyelesaikan proyek');
          } finally {
            setSubmitting(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primaryRed} />
      </View>
    );
  }

  if (!project) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyText}>Proyek tidak ditemukan.</Text>
      </View>
    );
  }

  const rabTotal = rabItems.reduce((sum, r) => sum + r.volume * r.unitPrice, 0);

  return (
    <View style={styles.container}>
      <GradientHeader
        title={project.title}
        subtitle={PROJECT_STATUS_LABEL[project.status]}
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* Info Proyek */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Informasi Proyek</Text>
          <Text style={styles.label}>Kategori: {project.category}</Text>
          <Text style={styles.label}>Alamat: {project.address}</Text>
          <Text style={styles.desc}>{project.description}</Text>

          {photoUrls.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }}>
              {photoUrls.map((url, idx) => (
                <Image key={idx} source={{ uri: url }} style={styles.thumb} />
              ))}
            </ScrollView>
          )}
        </View>

        {/* Aksi: Klaim Survei */}
        {project.status === 'pending_survey' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Survei Lapangan</Text>
            <Text style={styles.desc}>
              Klaim proyek ini untuk melakukan survei dan menyusun RAB bagi Client.
            </Text>
            <Pressable
              style={[styles.primaryBtn, submitting && styles.btnDisabled]}
              onPress={handleClaimSurvey}
              disabled={submitting}
            >
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Memproses...' : 'Klaim & Mulai Survei'}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Aksi: RAB Builder */}
        {project.status === 'negotiating' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Penyusunan RAB</Text>
            {rabItems.map((item, idx) => (
              <View key={idx} style={styles.rabRow}>
                <View style={styles.rabRowHeader}>
                  <Text style={styles.rabIndex}>Item #{idx + 1}</Text>
                  {rabItems.length > 1 && (
                    <Pressable onPress={() => handleRemoveRabRow(idx)}>
                      <Ionicons name="trash-outline" size={18} color={Colors.primaryRed} />
                    </Pressable>
                  )}
                </View>

                <Text style={styles.fieldLabel}>Divisi Pekerjaan (Opsional)</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.unitChips}
                >
                  {RAB_DIVISIONS.map((div) => (
                    <Pressable
                      key={div}
                      onPress={() => {
                        const clean = item.description.replace(/^\[[^\]]+\]\s*/, '');
                        handleUpdateRabRow(idx, { description: `[${div}] ${clean}` });
                      }}
                      style={styles.unitChip}
                    >
                      <Text style={styles.unitChipText}>{div}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <PaperInput
                  mode="outlined"
                  label="Uraian Pekerjaan (Divisi & Detail)"
                  placeholder="Contoh: [Dinding] Pasang Bata Merah + Plester"
                  value={item.description}
                  onChangeText={(t) => handleUpdateRabRow(idx, { description: t })}
                  style={styles.paperInput}
                />

                <View style={styles.rowInputs}>
                  <View style={{ flex: 1 }}>
                    <PaperInput
                      mode="outlined"
                      label="Volume"
                      placeholder="0"
                      keyboardType="numeric"
                      value={item.volume ? String(item.volume) : ''}
                      onChangeText={(t) => handleUpdateRabRow(idx, { volume: Number(t) || 0 })}
                      style={styles.paperInput}
                    />
                  </View>
                  <View style={{ flex: 2 }}>
                    <PaperInput
                      mode="outlined"
                      label="Harga Satuan (Rp)"
                      placeholder="150000"
                      keyboardType="numeric"
                      value={item.unitPrice ? String(item.unitPrice) : ''}
                      onChangeText={(t) => handleUpdateRabRow(idx, { unitPrice: Number(t) || 0 })}
                      style={styles.paperInput}
                    />
                  </View>
                </View>

                <Text style={styles.subtotalText}>
                  Subtotal: {formatRupiah(item.volume * item.unitPrice)}
                </Text>

                <Text style={styles.fieldLabel}>Satuan ({item.unit})</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.unitChips}
                >
                  {units.map((u) => {
                    const selected = item.unit === u.code;
                    return (
                      <Pressable
                        key={u.code}
                        onPress={() => handleUpdateRabRow(idx, { unit: u.code })}
                        style={[styles.unitChip, selected && styles.unitChipActive]}
                      >
                        <Text style={[styles.unitChipText, selected && styles.unitChipTextActive]}>
                          {u.code}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            ))}

            <Pressable style={styles.outlineBtn} onPress={handleAddRabRow}>
              <Text style={styles.outlineBtnText}>+ Tambah Item RAB</Text>
            </Pressable>

            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Estimasi RAB:</Text>
              <Text style={styles.totalValue}>{formatRupiah(rabTotal)}</Text>
            </View>

            <Pressable
              style={[styles.primaryBtn, submitting && styles.btnDisabled]}
              onPress={handleSubmitRab}
              disabled={submitting}
            >
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Mengirim...' : 'Kirim RAB ke Client'}
              </Text>
            </Pressable>
          </View>
        )}

        {/* Aksi: Laporan Progres Harian */}
        {project.status === 'in_progress' && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Laporan Progres Harian</Text>
            <PaperInput
              mode="outlined"
              label="Persentase Progres (0 - 100%)"
              keyboardType="numeric"
              value={progressPercent}
              onChangeText={setProgressPercent}
              style={styles.paperInput}
            />
            <PaperInput
              mode="outlined"
              label="Catatan Pekerjaan Hari Ini"
              multiline
              numberOfLines={3}
              value={logNotes}
              onChangeText={setLogNotes}
              style={styles.paperInput}
            />

            <Pressable style={styles.outlineBtn} onPress={handlePickLogPhotos}>
              <Text style={styles.outlineBtnText}>
                + Pilih Foto Progres ({logPhotos.length})
              </Text>
            </Pressable>

            <Pressable
              style={[styles.primaryBtn, submitting && styles.btnDisabled]}
              onPress={handleSubmitLog}
              disabled={submitting}
            >
              <Text style={styles.primaryBtnText}>
                {submitting ? 'Menyimpan...' : 'Kirim Laporan Harian'}
              </Text>
            </Pressable>

            <Pressable
              style={[styles.completeBtn, submitting && styles.btnDisabled]}
              onPress={handleMarkCompleted}
              disabled={submitting}
            >
              <Text style={styles.primaryBtnText}>Tandai Proyek Selesai (100%)</Text>
            </Pressable>
          </View>
        )}

        {/* Riwayat Laporan Harian */}
        {logs.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Riwayat Laporan ({logs.length})</Text>
            {logs.map((log) => (
              <View key={log.id} style={styles.logItem}>
                <View style={styles.logHeader}>
                  <Text style={styles.logPct}>{log.progressPercent}% Selesai</Text>
                  <Text style={styles.logDate}>
                    {new Date(log.createdAt).toLocaleDateString('id-ID')}
                  </Text>
                </View>
                <Text style={styles.desc}>{log.notes}</Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.backgroundLight },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: Colors.textSecondary, fontSize: 15 },
  header: {
    backgroundColor: Colors.darkNavy,
    paddingTop: 48,
    paddingBottom: 16,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  headerSub: { color: '#CBD5E1', fontSize: 13, marginTop: 2 },
  content: { padding: 16, gap: 16, paddingBottom: 40 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.darkNavy, marginBottom: 8 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: Colors.darkNavy, marginBottom: 4 },
  unitChips: { gap: 6, paddingBottom: 8 },
  unitChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  unitChipActive: {
    backgroundColor: Colors.primaryRed,
    borderColor: Colors.primaryRed,
  },
  unitChipText: { fontSize: 12, fontWeight: '600', color: Colors.darkNavy },
  unitChipTextActive: { color: '#fff' },
  label: { fontSize: 13, color: Colors.textSecondary, marginBottom: 4 },
  desc: { fontSize: 14, color: Colors.darkNavy, lineHeight: 20, marginTop: 4 },
  thumb: { width: 90, height: 90, borderRadius: 10, marginRight: 8 },
  paperInput: { backgroundColor: '#fff', marginBottom: 10 },
  subtotalText: { fontSize: 13, fontWeight: '700', color: Colors.darkNavy, textAlign: 'right', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: '#F8FAFC',
    marginBottom: 10,
  },
  rowInputs: { flexDirection: 'row', gap: 8 },
  rabRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 8,
    marginBottom: 12,
  },
  rabRowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  rabIndex: { fontSize: 13, fontWeight: '600', color: Colors.darkNavy },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 12,
  },
  totalLabel: { fontSize: 14, fontWeight: '600', color: Colors.textSecondary },
  totalValue: { fontSize: 16, fontWeight: '700', color: Colors.primaryRed },
  primaryBtn: {
    backgroundColor: Colors.primaryRed,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 8,
  },
  completeBtn: {
    backgroundColor: '#16A34A',
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  primaryBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  outlineBtn: {
    borderWidth: 1,
    borderColor: Colors.primaryRed,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 4,
  },
  outlineBtnText: { color: Colors.primaryRed, fontWeight: '600', fontSize: 13 },
  btnDisabled: { opacity: 0.6 },
  logItem: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginTop: 10,
  },
  logHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  logPct: { fontSize: 13, fontWeight: '700', color: Colors.primaryRed },
  logDate: { fontSize: 12, color: Colors.textSecondary },
});
