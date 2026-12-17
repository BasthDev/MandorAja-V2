import React from 'react';
import {
  Alert,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { launchCamera, launchImageLibrary } from '../../../lib/imagePicker';
import { Menu, TextInput as PaperInput } from 'react-native-paper';
import GradientHeader from '../../../components/GradientHeader';
import FadeSlideIn from '../../../components/FadeSlideIn';
import ProjectLogTimeline from '../../../components/ProjectLogTimeline';
import PhotoViewer from '../../../components/PhotoViewer';
import ExpenseRequestModal from '../../../components/ExpenseRequestModal';
import ExpenseReceiptThumb from '../../../components/ExpenseReceiptThumb';
import ConfirmDialog from '../../../components/ConfirmDialog';
import { showPopup } from '../../../components/Popup';
import { Colors } from '../../../lib/theme';
import {
  PROJECT_STATUS_LABEL,
  type Project,
  type RabItemInput,
} from '../../../lib/types';
import {
  claimProjectForSurvey,
  fetchProjectById,
  peekProject,
  fetchProjectExpenses,
  fetchProjectPayments,
  fetchUnreadChatCount,
  fetchUnits,
  getSignedPhotoUrls,
  submitDailyLog,
  submitProjectRab,
  updateProjectStatus,
  type ProjectExpense,
  type ProjectPayment,
  type UnitOption,
} from '../../../lib/api';
import { supabase } from '../../../lib/supabase';

function formatRupiah(num: number): string {
  return 'Rp ' + Math.round(num).toLocaleString('id-ID');
}

const RAB_DIVISIONS = [
  'I. Persiapan',
  'II. Tanah & Pondasi',
  'III. Struktur',
  'IV. Dinding & Plesteran',
  'V. Atap & Plafon',
  'VI. Lantai & Keramik',
  'VII. Pintu & Jendela',
  'VIII. MEP (Listrik & Air)',
  'IX. Pengecatan & Finishing',
];

export default function MandorProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [project, setProject] = React.useState<Project | null>(() =>
    id ? peekProject(id) : null,
  );
  const [photoUrls, setPhotoUrls] = React.useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(() => !(id && peekProject(id)));
  const [loadFailed, setLoadFailed] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [submitting, setSubmitting] = React.useState(false);
  const [unreadChat, setUnreadChat] = React.useState(0);

  useFocusEffect(
    React.useCallback(() => {
      if (!id) return;
      const refresh = () =>
        fetchUnreadChatCount(id).then(setUnreadChat).catch(() => {});
      refresh();
      // Badge realtime: update saat ada pesan masuk / status seen berubah
      const channel = supabase
        .channel(`unread-chat:${id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'chat_messages',
            filter: `project_id=eq.${id}`,
          },
          () => refresh(),
        )
        .subscribe();
      return () => {
        void supabase.removeChannel(channel);
      };
    }, [id]),
  );

  // RAB Builder state
  const [units, setUnits] = React.useState<UnitOption[]>([]);
  const [hasSubmittedRab, setHasSubmittedRab] = React.useState(false);
  const [rabRevisionNotes, setRabRevisionNotes] = React.useState<string | null>(null);
  const [submittedRabItems, setSubmittedRabItems] = React.useState<
    { description: string; spec?: string | null; volume: number; unit: string; total_price: number }[]
  >([]);
  const [showRabModal, setShowRabModal] = React.useState(false);
  const [rabItems, setRabItems] = React.useState<RabItemInput[]>([
    { description: '', volume: 1, unit: 'm2', unitPrice: 0 },
  ]);

  // Daily Log state
  const [logNotes, setLogNotes] = React.useState('');
  const [progressPercent, setProgressPercent] = React.useState('50');
  const [logPhotos, setLogPhotos] = React.useState<string[]>([]);
  const [unitMenuIdx, setUnitMenuIdx] = React.useState<number | null>(null);

  // Project expenses state
  const [expenses, setExpenses] = React.useState<ProjectExpense[]>([]);
  const [payments, setPayments] = React.useState<ProjectPayment[]>([]);
  const [showExpenseModal, setShowExpenseModal] = React.useState(false);

  const sortedUnits = React.useMemo(
    () =>
      [...units].sort((a, b) =>
        a.code.localeCompare(b.code, 'id', { numeric: true }),
      ),
    [units],
  );

  const loadData = React.useCallback(async () => {
    if (!id) return;
    try {
      const p = await fetchProjectById(id);
      setProject(p);
      // Signing URL foto tidak blocking — jalankan di background
      if (p?.photoPaths?.length) {
        getSignedPhotoUrls(p.photoPaths)
          .then(setPhotoUrls)
          .catch(() => {});
      }
      const unitList = await fetchUnits();
      setUnits(unitList);
      setExpenses(await fetchProjectExpenses(id));
      setPayments(await fetchProjectPayments(id));
    } catch (e) {
      showPopup({ type: 'error', title: 'Error', message: e instanceof Error ? e.message : 'Gagal memuat proyek' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  React.useEffect(() => {
    let active = true;
    if (!id) return;
    (async () => {
      try {
        const p = await fetchProjectById(id);
        if (!active) return;
        setProject(p);
        // Signing URL foto tidak blocking render — background saja
        if (p?.photoPaths?.length) {
          getSignedPhotoUrls(p.photoPaths)
            .then((urls) => {
              if (active) setPhotoUrls(urls);
            })
            .catch(() => {});
        }
        const [unitList, existingQ, expList, payList] = await Promise.all([
          fetchUnits(),
          supabase
            .from('quotations')
            .select('id, items, status, revision_notes')
            .eq('project_id', id)
            .order('version', { ascending: false })
            .limit(1)
            .maybeSingle(),
          fetchProjectExpenses(id),
          fetchProjectPayments(id),
        ]);
        if (!active) return;
        setUnits(unitList);
        setExpenses(expList);
        setPayments(payList);
        setHasSubmittedRab(Boolean(existingQ.data));
        const isRevision = existingQ.data?.status === 'revision_requested';
        setRabRevisionNotes(
          isRevision ? (((existingQ.data?.revision_notes as string | null) ?? '')) : null,
        );
        if (existingQ.data && Array.isArray(existingQ.data.items)) {
          setSubmittedRabItems(existingQ.data.items);
          // Mode revisi: isi builder dengan item RAB sebelumnya agar mudah diedit
          if (isRevision) {
            const mapped = (existingQ.data.items as Record<string, unknown>[]).map((it) => ({
              division: (it.division as string) ?? undefined,
              description: (it.description as string) ?? '',
              spec: (it.spec as string) ?? '',
              costType: ((it.cost_type as string) ?? 'borongan') as 'borongan' | 'material' | 'upah',
              volume: Number(it.volume ?? 0),
              unit: (it.unit as string) ?? 'm2',
              unitPrice: Number(it.unit_price ?? 0),
            }));
            if (mapped.length > 0) setRabItems(mapped);
          }
        }
      } catch (e) {
        if (active) {
          setLoadFailed(true);
          showPopup({ type: 'error', title: 'Error', message: e instanceof Error ? e.message : 'Gagal memuat proyek' });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const handleClaimSurvey = async () => {
    if (!project) return;
    setSubmitting(true);
    try {
      await claimProjectForSurvey(project.id);
      showPopup({ type: 'success', title: 'Berhasil', message: 'Proyek berhasil diklaim untuk survei & penyusunan RAB.' });
      await loadData();
    } catch (e) {
      showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Terjadi kesalahan' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddRabRow = () => {
    setRabItems((prev) => [...prev, { description: '', volume: 1, unit: 'm2', unitPrice: 0 }]);
  };

  const handlePrefillDemoRab = () => {
    setRabItems([
      {
        division: 'I. Persiapan',
        description: '[I. Persiapan] Pembersihan & pasang bowplank',
        spec: 'Area teras 4x3m',
        costType: 'borongan',
        volume: 12,
        unit: 'm2',
        unitPrice: 25000,
      },
      {
        division: 'II. Tanah & Pondasi',
        description: '[II. Tanah & Pondasi] Galian & pondasi batu kali',
        spec: 'Campuran 1 PC : 4 PP',
        costType: 'borongan',
        volume: 2,
        unit: 'm3',
        unitPrice: 950000,
      },
      {
        division: 'VI. Lantai & Keramik',
        description: '[VI. Lantai & Keramik] Cor lantai + pasang keramik teras',
        spec: 'Keramik anti-slip 40x40',
        costType: 'borongan',
        volume: 12,
        unit: 'm2',
        unitPrice: 185000,
      },
      {
        division: 'V. Atap & Plafon',
        description: '[V. Atap & Plafon] Rangka baja ringan + atap spandek',
        spec: 'Spandek pasir 0.35mm',
        costType: 'borongan',
        volume: 12,
        unit: 'm2',
        unitPrice: 160416,
      },
    ]);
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
      showPopup({ type: 'info', title: 'Validasi', message: 'Isi minimal satu item RAB dengan lengkap.' });
      return;
    }
    setSubmitting(true);
    try {
      await submitProjectRab(project.id, valid);
      setHasSubmittedRab(true);
      showPopup({ type: 'success', title: 'RAB Terkirim', message: 'RAB berhasil dikirim ke Admin untuk direview & penetapan harga jasa.' });
      await loadData();
    } catch (e) {
      showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal mengirim RAB' });
    } finally {
      setSubmitting(false);
    }
  };

  const handlePickLogPhotos = () => {
    Alert.alert('Pilih Foto Progres', 'Ambil foto dari:', [
      {
        text: 'Kamera',
        onPress: async () => {
          try {
            const perm = await ImagePicker.requestCameraPermissionsAsync();
            if (!perm.granted) {
              showPopup({ type: 'error', title: 'Izin Diperlukan', message: 'Izin kamera diperlukan untuk mengambil foto.' });
              return;
            }
            const res = await launchCamera({ quality: 0.7 });
            if (!res.canceled && res.assets[0]) {
              setLogPhotos((prev) => [...prev, res.assets[0].uri]);
            }
          } catch (e) {
            showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal membuka kamera.' });
          }
        },
      },
      {
        text: 'Galeri',
        onPress: async () => {
          try {
            const res = await launchImageLibrary({
              mediaTypes: ['images'],
              allowsMultipleSelection: true,
              quality: 0.7,
            });
            if (!res.canceled) {
              setLogPhotos((prev) => [...prev, ...res.assets.map((a) => a.uri)]);
            }
          } catch (e) {
            showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal membuka galeri.' });
          }
        },
      },
      { text: 'Batal', style: 'cancel' },
    ]);
  };

  const handleSubmitLog = async () => {
    if (!project) return;
    const pct = Math.min(100, Math.max(0, Number(progressPercent) || 0));
    if (logNotes.trim().length < 3) {
      showPopup({ type: 'info', title: 'Validasi', message: 'Catatan progres lapangan minimal 3 karakter.' });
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
      showPopup({ type: 'success', title: 'Terkirim', message: 'Laporan progres harian berhasil disimpan.' });
      await loadData();
    } catch (e) {
      showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal menyimpan laporan' });
    } finally {
      setSubmitting(false);
    }
  };

  const [showCompleteConfirm, setShowCompleteConfirm] = React.useState(false);

  const handleMarkCompleted = () => {
    if (!project) return;
    setShowCompleteConfirm(true);
  };

  const confirmMarkCompleted = async () => {
    if (!project) return;
    setShowCompleteConfirm(false);
    setSubmitting(true);
    try {
      // Insert log 100% dulu — trigger project_logs mewajibkan status in_progress
      try {
        await submitDailyLog({
          projectId: project.id,
          notes: 'Proyek ditandai selesai. Pekerjaan 100% rampung.',
          progressPercent: 100,
          photoUris: [],
        });
      } catch (logErr) {
        console.warn('Auto log gagal:', logErr);
      }
      await updateProjectStatus(project.id, 'completed');
      await loadData();
    } catch (e) {
      showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal menyelesaikan proyek' });
    } finally {
      setSubmitting(false);
    }
  };

  const rabTotal = rabItems.reduce((sum, r) => sum + r.volume * r.unitPrice, 0);

  // Rekonsiliasi kas proyek
  const danaMasuk = payments
    .filter((p) => p.status === 'verified')
    .reduce((s, p) => s + p.amount, 0);
  const biayaDisetujui = expenses
    .filter((e) => e.status === 'approved')
    .reduce((s, e) => s + e.amount, 0);
  const biayaMenunggu = expenses
    .filter((e) => e.status === 'pending')
    .reduce((s, e) => s + e.amount, 0);
  const sisaKas = danaMasuk - biayaDisetujui;
  const paguModal = submittedRabItems.reduce((s, i) => s + Number(i.total_price || 0), 0);

  return (
    <LinearGradient
      colors={Colors.bgGradient}
      style={styles.container}
    >
      <GradientHeader
        title={project?.title ?? ''}
        subtitle={project ? PROJECT_STATUS_LABEL[project.status] : ''}
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </Pressable>
        }
        trailing={
          <Pressable
            onPress={() => {
              if (project?.status === 'pending_survey') return;
              if (project) router.push(`/chat/${project.id}`);
            }}
            disabled={!project || project.status === 'pending_survey'}
            style={[
              styles.headerChatBtn,
              (!project || project.status === 'pending_survey') && { opacity: 0.5 },
            ]}
          >
            <Ionicons name="chatbubbles-outline" size={22} color="#fff" />
            {project && project.status !== 'pending_survey' && unreadChat > 0 && (
              <View style={styles.headerBadge}>
                <Text style={styles.headerBadgeText}>
                  {unreadChat > 99 ? '99+' : unreadChat}
                </Text>
              </View>
            )}
          </Pressable>
        }
      />

      {project ? (
        <ScrollView contentContainerStyle={styles.content}>
          <FadeSlideIn beginY={14} style={{ gap: 16 }}>
          {/* Info Proyek */}
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Informasi Proyek</Text>

            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Kategori</Text>
              <Text style={styles.infoValue}>{project.category}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Alamat</Text>
              <Text style={styles.infoValue}>{project.address}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoLabel}>Koordinat</Text>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Text style={[styles.infoValue, { flex: 0 }]}>
                  {project.latitude.toFixed(5)}, {project.longitude.toFixed(5)}
                </Text>
                <Pressable
                  onPress={() =>
                    Linking.openURL(
                      `https://www.google.com/maps/search/?api=1&query=${project.latitude},${project.longitude}`,
                    )
                  }
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                    backgroundColor: Colors.primaryRed,
                  }}
                >
                  <Ionicons name="map-outline" size={14} color="#fff" />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#fff' }}>
                    Lihat di Map
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.divider} />
            <Text style={styles.descLabel}>Deskripsi</Text>
            <Text style={styles.desc}>{project.description}</Text>

            {photoUrls.length > 0 && (
              <>
                <View style={styles.divider} />
                <Text style={styles.descLabel}>Foto Survei ({photoUrls.length})</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 8 }}
                >
                  {photoUrls.map((url, idx) => (
                    <Pressable key={idx} onPress={() => setViewerIndex(idx)}>
                      <Image source={{ uri: url }} style={styles.thumb} />
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}

            {hasSubmittedRab && (
              <Pressable
                onPress={() => router.push(`/mandor/project/rab/${project.id}`)}
                style={styles.lihatRabBtn}
              >
                <Text style={styles.lihatRabText}>Lihat Rincian RAB</Text>
                <Ionicons name="chevron-forward" size={16} color={Colors.darkNavy} />
              </Pressable>
            )}
          </View>

          {/* Diskusi dengan Client — dikunci sampai proyek diklaim */}
          <Pressable
            onPress={() => {
              if (project.status === 'pending_survey') return;
              router.push(`/chat/${project.id}`);
            }}
            style={[styles.card, styles.chatLink, project.status === 'pending_survey' && { opacity: 0.55 }]}
          >
            <View style={styles.chatLinkIcon}>
              <Ionicons
                name={project.status === 'pending_survey' ? 'lock-closed-outline' : 'chatbubbles-outline'}
                size={20}
                color={project.status === 'pending_survey' ? Colors.textSecondary : Colors.primaryRed}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Diskusi Proyek</Text>
              <Text style={styles.desc}>
                {project.status === 'pending_survey'
                  ? 'Klaim proyek terlebih dahulu untuk mulai diskusi'
                  : 'Chat langsung dengan client terkait proyek ini'}
              </Text>
            </View>
            {unreadChat > 0 && (
              <View
                style={{
                  backgroundColor: Colors.primaryRed,
                  borderRadius: 12,
                  minWidth: 22,
                  height: 22,
                  paddingHorizontal: 6,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 6,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                  {unreadChat > 99 ? '99+' : unreadChat}
                </Text>
              </View>
            )}
            {project.status === 'pending_survey' ? (
              <Ionicons name="lock-closed" size={16} color={Colors.textSecondary} />
            ) : (
              <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
            )}
          </Pressable>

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
          {project.status === 'negotiating' && hasSubmittedRab && rabRevisionNotes === null && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>RAB Sudah Dikirim</Text>
              <Text style={styles.desc}>
                RAB untuk proyek ini sudah dikirim ke Admin dan tidak dapat dikirim ulang. Menunggu review Admin & persetujuan Client.
              </Text>
            </View>
          )}

          {project.status === 'negotiating' && (!hasSubmittedRab || rabRevisionNotes !== null) && (
            <View style={styles.card}>
              {rabRevisionNotes !== null && (
                <View style={styles.revisionNotice}>
                  <Ionicons name="chatbubble-ellipses-outline" size={18} color="#B45309" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.revisionNoticeTitle}>Client Meminta Revisi RAB</Text>
                    <Text style={styles.revisionNoticeText}>
                      {rabRevisionNotes || 'Tidak ada catatan revisi.'}
                    </Text>
                  </View>
                </View>
              )}
              <View style={styles.rabRowHeader}>
                <Text style={styles.sectionTitle}>
                  {rabRevisionNotes !== null ? 'Revisi RAB (Versi Baru)' : 'Penyusunan RAB'}
                </Text>
                <Pressable onPress={handlePrefillDemoRab}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: Colors.primaryRed }}>
                    + Isi Contoh RAB
                  </Text>
                </Pressable>
              </View>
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
                    label="Uraian Pekerjaan"
                    placeholder="Contoh: Pasangan Pondasi Batu Kali"
                    multiline
                    value={item.description}
                    onChangeText={(t) => handleUpdateRabRow(idx, { description: t })}
                    style={styles.paperInput}
                  />
                  <PaperInput
                    mode="outlined"
                    label="Spesifikasi Singkat (RKS / Mutu)"
                    placeholder="Contoh: Campuran 1 PC : 4 PP / Mutu K-225"
                    multiline
                    value={item.spec ?? ''}
                    onChangeText={(t) => handleUpdateRabRow(idx, { spec: t })}
                    style={styles.paperInput}
                  />

                  <Text style={styles.fieldLabel}>Tipe Biaya</Text>
                  <View style={[styles.rowInputs, { marginBottom: 10 }]}>
                    {(['borongan', 'material', 'upah'] as const).map((ct) => {
                      const active = (item.costType ?? 'borongan') === ct;
                      return (
                        <Pressable
                          key={ct}
                          onPress={() => handleUpdateRabRow(idx, { costType: ct })}
                          style={[styles.unitChip, active && styles.unitChipActive, { flex: 1, alignItems: 'center' }]}
                        >
                          <Text style={[styles.unitChipText, active && styles.unitChipTextActive]}>
                            {ct === 'borongan' ? 'Borongan' : ct === 'material' ? 'Material' : 'Upah'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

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
                    Subtotal: {formatRupiah(item.volume * item.unitPrice)} (
                    {rabTotal > 0 ? (((item.volume * item.unitPrice) / rabTotal) * 100).toFixed(1) : '0.0'}%)
                  </Text>

                  <Text style={styles.fieldLabel}>Satuan</Text>
                  <Menu
                    visible={unitMenuIdx === idx}
                    onDismiss={() => setUnitMenuIdx(null)}
                    anchor={
                      <Pressable
                        onPress={() => setUnitMenuIdx(idx)}
                        style={styles.unitDropdown}
                      >
                        <Text style={styles.unitDropdownText}>
                          {item.unit}
                        </Text>
                        <Ionicons name="chevron-down" size={16} color={Colors.textSecondary} />
                      </Pressable>
                    }
                    anchorPosition="bottom"
                  >
                    {sortedUnits.map((u) => (
                      <Menu.Item
                        key={u.code}
                        title={`${u.code} — ${u.name}`}
                        onPress={() => {
                          handleUpdateRabRow(idx, { unit: u.code });
                          setUnitMenuIdx(null);
                        }}
                      />
                    ))}
                  </Menu>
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
                  {submitting
                    ? 'Mengirim...'
                    : rabRevisionNotes !== null
                      ? 'Kirim Revisi RAB ke Admin'
                      : 'Kirim RAB ke Admin'}
                </Text>
              </Pressable>
            </View>
          )}

          {/* Aksi: Menunggu DP */}
          {project.status === 'awaiting_dp' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Menunggu Pembayaran DP</Text>
              <Text style={styles.desc}>
                RAB telah disetujui Client. Menunggu Client mengunggah bukti transfer DP dan verifikasi dari Admin sebelum pengerjaan dimulai.
              </Text>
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

              <View style={styles.rowInputs}>
                <Pressable
                  style={[styles.outlineBtn, { flex: 1, marginTop: 0, height: 46, justifyContent: 'center' }]}
                  onPress={handlePickLogPhotos}
                >
                  <Text style={styles.outlineBtnText}>
                    Foto ({logPhotos.length})
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.primaryBtn, { flex: 2, marginTop: 0, height: 46, justifyContent: 'center' }, submitting && styles.btnDisabled]}
                  onPress={handleSubmitLog}
                  disabled={submitting}
                >
                  <Text style={styles.primaryBtnText}>
                    {submitting ? 'Menyimpan...' : 'Kirim Laporan'}
                  </Text>
                </Pressable>
              </View>

              <View style={styles.completeDivider} />
              <Pressable
                style={[styles.completeBtn, submitting && styles.btnDisabled]}
                onPress={handleMarkCompleted}
                disabled={submitting}
              >
                <Text style={styles.primaryBtnText}>Tandai Proyek Selesai (100%)</Text>
              </Pressable>
            </View>
          )}

          {/* Pengajuan Biaya */}
          {project.status === 'in_progress' && (
            <View style={styles.card}>
              <View style={styles.expenseHeader}>
                <Text style={styles.sectionTitle}>Pengajuan Biaya</Text>
                <Pressable onPress={() => setShowExpenseModal(true)} style={styles.expenseAddBtn}>
                  <Ionicons name="add" size={16} color="#fff" />
                  <Text style={styles.expenseAddText}>Ajukan</Text>
                </Pressable>
              </View>
              <View style={styles.cashGrid}>
                <View style={styles.cashCell}>
                  <Text style={styles.cashLabel}>Dana Masuk</Text>
                  <Text style={styles.cashValue}>{formatRupiah(danaMasuk)}</Text>
                </View>
                <View style={styles.cashCell}>
                  <Text style={styles.cashLabel}>Biaya Disetujui</Text>
                  <Text style={styles.cashValue}>{formatRupiah(biayaDisetujui)}</Text>
                </View>
                <View style={styles.cashCell}>
                  <Text style={styles.cashLabel}>Menunggu</Text>
                  <Text style={styles.cashValue}>{formatRupiah(biayaMenunggu)}</Text>
                </View>
                <View style={[styles.cashCell, sisaKas < 0 && { backgroundColor: '#FEF2F2' }]}>
                  <Text style={styles.cashLabel}>Sisa Kas</Text>
                  <Text style={[styles.cashValue, sisaKas < 0 && { color: '#B91C1C' }]}>
                    {formatRupiah(sisaKas)}
                  </Text>
                </View>
              </View>
              {paguModal > 0 && (
                <Text style={styles.cashPagu}>Pagu RAB modal: {formatRupiah(paguModal)}</Text>
              )}
              {expenses.length === 0 ? (
                <Text style={styles.desc}>Belum ada pengajuan biaya untuk proyek ini.</Text>
              ) : (
                expenses.map((ex) => (
                  <View key={ex.id} style={styles.expenseRow}>
                    {ex.receiptPath ? <ExpenseReceiptThumb path={ex.receiptPath} /> : null}
                    <View style={{ flex: 1 }}>
                      <View style={styles.expenseTopRow}>
                        <Text style={styles.expenseType}>
                          {ex.expenseType === 'material'
                            ? 'Material'
                            : ex.expenseType === 'labor_wage'
                              ? 'Upah'
                              : 'Operasional'}
                        </Text>
                        <Text
                          style={[
                            styles.expenseStatus,
                            ex.status === 'approved' && { color: '#047857' },
                            ex.status === 'rejected' && { color: '#B91C1C' },
                          ]}
                        >
                          {ex.status === 'pending'
                            ? 'Menunggu'
                            : ex.status === 'approved'
                              ? 'Disetujui'
                              : 'Ditolak'}
                        </Text>
                      </View>
                      <Text style={styles.expenseDesc} numberOfLines={2}>{ex.description}</Text>
                      <Text style={styles.expenseAmount}>
                        Rp {Math.round(ex.amount).toLocaleString('id-ID')}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          {/* Riwayat Laporan Harian */}
          <ProjectLogTimeline projectId={project.id} />
          </FadeSlideIn>
        </ScrollView>
      ) : loading ? (
        <View style={{ flex: 1 }} />
      ) : (
        <View style={styles.loadingWrap}>
          <Ionicons name="cloud-offline-outline" size={40} color={Colors.textSecondary} />
          <Text style={styles.loadingText}>
            {loadFailed ? 'Gagal memuat detail proyek.' : 'Proyek tidak ditemukan.'}
          </Text>
          <Pressable
            onPress={() => {
              setLoading(true);
              setLoadFailed(false);
              setReloadKey((k) => k + 1);
            }}
            style={styles.retryBtn}
          >
            <Text style={styles.retryText}>Coba Lagi</Text>
          </Pressable>
        </View>
      )}

      {project && (
        <ExpenseRequestModal
          projectId={project.id}
          visible={showExpenseModal}
          onClose={() => setShowExpenseModal(false)}
          onSubmitted={() => {
            showPopup({ type: 'success', title: 'Terkirim', message: 'Pengajuan biaya dikirim ke admin untuk disetujui.' });
            loadData();
          }}
        />
      )}

      <ConfirmDialog
        visible={showCompleteConfirm}
        title="Selesaikan Proyek?"
        message={`Proyek akan ditandai selesai dan masa garansi dimulai.${
          expenses.filter((e) => e.status === 'pending').length > 0
            ? `\n\nMasih ada ${expenses.filter((e) => e.status === 'pending').length} pengajuan biaya menunggu approval admin.`
            : ''
        }`}
        confirmText="Selesaikan"
        onConfirm={confirmMarkCompleted}
        onCancel={() => setShowCompleteConfirm(false)}
      />

      <Modal visible={showRabModal} animationType="slide" onRequestClose={() => setShowRabModal(false)}>
        <View style={styles.container}>
          <GradientHeader
            title="Rincian RAB Proyek"
            subtitle={project?.title ?? ''}
            leading={
              <Pressable onPress={() => setShowRabModal(false)} style={styles.backBtn}>
                <Ionicons name="chevron-back" size={24} color="#fff" />
              </Pressable>
            }
          />
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Daftar Item Pekerjaan</Text>
              {submittedRabItems.length === 0 ? (
                <Text style={styles.desc}>Belum ada item RAB.</Text>
              ) : (
                submittedRabItems.map((it, i) => (
                  <View key={i} style={styles.rabPreviewRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rabPreviewTitle}>{it.description}</Text>
                      {it.spec ? <Text style={styles.rabPreviewSpec}>{it.spec}</Text> : null}
                    </View>
                    <Text style={styles.rabPreviewMeta}>
                      {it.volume} {it.unit}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </View>
      </Modal>

      <PhotoViewer
        urls={photoUrls}
        index={viewerIndex ?? 0}
        visible={viewerIndex !== null}
        onClose={() => setViewerIndex(null)}
      />
    </LinearGradient >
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
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.darkNavy, marginBottom: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: Colors.darkNavy, marginBottom: 4 },
  unitChips: { gap: 6, paddingBottom: 8 },
  unitDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 10,
  },
  unitDropdownText: { fontSize: 14, fontWeight: '600', color: Colors.darkNavy },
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
  thumb: { width: 96, height: 96, borderRadius: 12, backgroundColor: '#F1F5F9' },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 8,
  },
  infoLabel: {
    width: 76,
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  infoValue: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.darkNavy,
  },
  divider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 12 },
  descLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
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
  lihatRabBtn: {
    marginTop: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lihatRabText: { fontSize: 13, fontWeight: '700', color: Colors.darkNavy },
  rabPreviewBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  rabPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    paddingBottom: 6,
  },
  rabPreviewTitle: { fontSize: 12, fontWeight: '600', color: Colors.darkNavy },
  rabPreviewSpec: { fontSize: 11, color: Colors.textSecondary },
  rabPreviewMeta: { fontSize: 12, fontWeight: '700', color: Colors.primaryRed, marginLeft: 8 },
  completeDivider: { height: 1, backgroundColor: '#E2E8F0', marginVertical: 14 },
  chatLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  chatLinkIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  revisionNotice: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  revisionNoticeTitle: { fontSize: 13, fontWeight: '700', color: '#B45309' },
  revisionNoticeText: { fontSize: 12, color: '#92400E', marginTop: 2, lineHeight: 17 },
  headerChatBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#fff',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Colors.primaryRed,
  },
  headerBadgeText: {
    color: Colors.primaryRed,
    fontSize: 10,
    fontWeight: '700',
  },
  expenseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  expenseAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primaryRed,
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  expenseAddText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  expenseRow: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  expenseTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  expenseType: { fontSize: 12, fontWeight: '700', color: Colors.darkNavy },
  expenseStatus: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  expenseDesc: { fontSize: 12, color: Colors.textSecondary, marginTop: 2 },
  expenseAmount: { fontSize: 13, fontWeight: '700', color: Colors.primaryRed, marginTop: 4 },
  cashGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  cashCell: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cashLabel: { fontSize: 10, fontWeight: '700', color: Colors.textSecondary, textTransform: 'uppercase' },
  cashValue: { fontSize: 13, fontWeight: '800', color: Colors.darkNavy, marginTop: 3 },
  cashPagu: { fontSize: 11, color: Colors.textMuted, marginBottom: 4 },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 4,
    backgroundColor: Colors.primaryRed,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 24,
  },
  retryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
