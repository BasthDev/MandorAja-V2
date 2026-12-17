import React, { useCallback, useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { launchImageLibrary } from '../../../lib/imagePicker';
import { Colors } from '../../../lib/theme';
import FadeSlideIn from '../../../components/FadeSlideIn';
import type { Project } from '../../../lib/types';
import { PROJECT_STATUS_LABEL } from '../../../lib/types';
import {
  fetchApprovedQuotationForProject,
  fetchProjectPayments,
  fetchUnreadChatCount,
  getPaymentProofUrl,
  getSignedPhotoUrls,
  submitPaymentProof,
  type ApprovedQuotation,
  type ProjectPayment,
} from '../../../lib/api';
import { supabase } from '../../../lib/supabase';
import GradientHeader from '../../../components/GradientHeader';
import CameraCapture from '../../../components/CameraCapture';
import OptionPickerDialog from '../../../components/OptionPickerDialog';
import ImageConfirmDialog from '../../../components/ImageConfirmDialog';
import ProjectLogTimeline from '../../../components/ProjectLogTimeline';
import PhotoViewer from '../../../components/PhotoViewer';
import { showPopup } from '../../../components/Popup';

export default function ProjectDetailScreen() {
  const params = useLocalSearchParams<{ id: string; data?: string }>();
  const project: Project | null = params.data
    ? (JSON.parse(params.data) as Project)
    : null;

  const [photoUrls, setPhotoUrls] = useState<string[] | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [proofViewer, setProofViewer] = useState<string | null>(null);
  const [quotation, setQuotation] = useState<ApprovedQuotation | null>(null);
  const [payments, setPayments] = useState<ProjectPayment[]>([]);
  const [uploadingPaymentId, setUploadingPaymentId] = useState<string | null>(null);
  const [proofPickerPayment, setProofPickerPayment] = useState<ProjectPayment | null>(null);
  const [cameraPayment, setCameraPayment] = useState<ProjectPayment | null>(null);
  const [pendingProof, setPendingProof] = useState<{ pay: ProjectPayment; uri: string } | null>(null);
  const [proofUrls, setProofUrls] = useState<Record<string, string>>({});
  const [unreadChat, setUnreadChat] = useState(0);

  const projectId = project?.id;
  useFocusEffect(
    useCallback(() => {
      if (!projectId) return;
      const refresh = () =>
        fetchUnreadChatCount(projectId).then(setUnreadChat).catch(() => {});
      refresh();
      // Badge realtime: update saat ada pesan masuk / status seen berubah
      const channel = supabase
        .channel(`unread-chat:${projectId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'chat_messages',
            filter: `project_id=eq.${projectId}`,
          },
          () => refresh(),
        )
        .subscribe();
      return () => {
        void supabase.removeChannel(channel);
      };
    }, [projectId]),
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      const withProof = payments.filter((m) => m.proofImagePath);
      const map: Record<string, string> = {};
      await Promise.all(
        withProof.map(async (m) => {
          const u = await getPaymentProofUrl(m.proofImagePath as string);
          if (u) map[m.id] = u;
        }),
      );
      if (mounted) setProofUrls(map);
    })();
    return () => {
      mounted = false;
    };
  }, [payments]);

  const loadPayments = () => {
    if (!project?.id) return;
    fetchProjectPayments(project.id).then(setPayments);
  };

  useEffect(() => {
    if (!project?.id) return;
    fetchApprovedQuotationForProject(project.id).then(setQuotation);
    loadPayments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project?.id]);


  useEffect(() => {
    if (!project || project.photoPaths.length === 0) return;
    let mounted = true;
    getSignedPhotoUrls(project.photoPaths).then((urls) => {
      if (mounted) setPhotoUrls(urls);
    });
    return () => {
      mounted = false;
    };
  }, [project]);

  if (!project) {
    return (
      <View style={styles.center}>
        <Text style={styles.muted}>Proyek tidak ditemukan.</Text>
      </View>
    );
  }

  const p = project;
  const subtitle = `${p.category} • ${PROJECT_STATUS_LABEL[p.status] ?? p.status}`;
  const sortedPayments = [...payments].sort((a, b) => a.terminOrder - b.terminOrder);

  const canUploadProof = (pay: ProjectPayment): boolean => {
    if (pay.status !== 'unpaid' && pay.status !== 'rejected') return false;
    if (pay.terminOrder === 1) return p.status === 'awaiting_dp';
    return p.status === 'in_progress' || p.status === 'completed';
  };

  const uploadProofUri = async (pay: ProjectPayment, uri: string) => {
    setUploadingPaymentId(pay.id);
    try {
      await submitPaymentProof({ payment: pay, imageUri: uri });
      showPopup({ type: 'success', title: 'Terkirim', message: 'Bukti transfer berhasil diunggah. Menunggu verifikasi admin.' });
      loadPayments();
    } catch (e) {
      showPopup({ type: 'error', title: 'Gagal', message: e instanceof Error ? e.message : 'Gagal mengunggah bukti transfer' });
    } finally {
      setUploadingPaymentId(null);
    }
  };

  const confirmProofUpload = async () => {
    const pending = pendingProof;
    if (!pending) return;
    await uploadProofUri(pending.pay, pending.uri);
    setPendingProof(null);
  };

  const pickProofFromGallery = async (pay: ProjectPayment) => {
    try {
      const res = await launchImageLibrary({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!res.canceled && res.assets[0]) {
        setPendingProof({ pay, uri: res.assets[0].uri });
      }
    } catch (e) {
      showPopup({
        type: 'error',
        title: 'Gagal',
        message: e instanceof Error ? e.message : 'Gagal membuka galeri.',
      });
    }
  };

  const paymentStatusLabel = (s: string): string => {
    switch (s) {
      case 'unpaid': return 'Belum dibayar';
      case 'pending_verification': return 'Menunggu verifikasi';
      case 'verified': return 'Terverifikasi';
      case 'rejected': return 'Ditolak';
      case 'cancelled': return 'Dibatalkan';
      default: return s;
    }
  };

  return (
    <LinearGradient colors={Colors.bgGradient} style={styles.container}>
      <GradientHeader
        title={p.title}
        subtitle={subtitle}
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </Pressable>
        }
        trailing={
          <Pressable
            onPress={() => p.mandorId && router.push(`/chat/${p.id}`)}
            disabled={!p.mandorId}
            style={[styles.headerChatBtn, !p.mandorId && { opacity: 0.5 }]}
          >
            <Ionicons name="chatbubbles-outline" size={22} color="#fff" />
            {p.mandorId && unreadChat > 0 && (
              <View style={styles.headerBadge}>
                <Text style={styles.headerBadgeText}>
                  {unreadChat > 99 ? '99+' : unreadChat}
                </Text>
              </View>
            )}
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <FadeSlideIn beginY={14}>
        <View style={[styles.card, { marginTop: 0 }]}>
          <Text style={styles.cardTitle}>Informasi Proyek</Text>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Kategori</Text>
            <Text style={styles.infoValue}>{p.category}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Alamat</Text>
            <Text style={styles.infoValue}>{p.address}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Koordinat</Text>
            <Text style={styles.infoValue}>
              {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)}
            </Text>
          </View>

          <View style={styles.divider} />
          <Text style={styles.descLabel}>Deskripsi</Text>
          <Text style={styles.desc}>{p.description}</Text>

          {photoUrls && photoUrls.length > 0 && (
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
        </View>

        <Pressable
          onPress={() => p.mandorId && router.push(`/chat/${p.id}`)}
          disabled={!p.mandorId}
          style={[
            styles.card,
            styles.chatLink,
            { marginTop: 14, opacity: p.mandorId ? 1 : 0.6 },
          ]}
        >
          <View style={styles.chatLinkIcon}>
            <Ionicons
              name={p.mandorId ? 'chatbubbles-outline' : 'lock-closed-outline'}
              size={20}
              color={Colors.primaryRed}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Diskusi Proyek</Text>
            <Text style={{ fontSize: 12, color: Colors.textSecondary, marginTop: 2 }}>
              {p.mandorId
                ? 'Chat langsung dengan mandor terkait proyek ini'
                : 'Menunggu mandor ditugaskan'}
            </Text>
          </View>
          {p.mandorId && unreadChat > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadBadgeText}>
                {unreadChat > 99 ? '99+' : unreadChat}
              </Text>
            </View>
          )}
          <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
        </Pressable>

        {quotation && (
          <View style={[styles.card, { marginTop: 12 }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.cardTitle}>Penawaran RAB</Text>
              <Text style={{ fontSize: 16, fontWeight: '700', color: Colors.primaryRed }}>
                Rp {Math.round(quotation.totalAmount).toLocaleString('id-ID')}
              </Text>
            </View>
            <Text style={{ fontSize: 12, color: Colors.textSecondary, marginTop: 4 }}>
              {quotation.items.length} item pekerjaan • sudah termasuk biaya jasa
            </Text>
            <Pressable
              onPress={() => router.push(`/client/project/rab/${p.id}`)}
              style={styles.rabLinkBtn}
            >
              <Text style={styles.rabLinkText}>Lihat RAB &amp; Harga</Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.primaryRed} />
            </Pressable>
          </View>
        )}

        {quotation && (p.status === 'awaiting_dp' || sortedPayments.length > 0) && (
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={styles.cardTitle}>Pembayaran Termin</Text>
            <Text style={{ fontSize: 12, color: Colors.textSecondary, marginTop: 4, marginBottom: 10 }}>
              Transfer ke rekening resmi MandorAja, lalu upload bukti transfer.
            </Text>
            {sortedPayments.length === 0 ? (
              <Text style={{ fontSize: 12, color: Colors.textMuted }}>
                Tagihan akan muncul setelah RAB disetujui.
              </Text>
            ) : (
              sortedPayments.map((pay) => {
                const pUrl = proofUrls[pay.id];
                const uploading = uploadingPaymentId === pay.id;
                return (
                  <View key={pay.id} style={styles.terminBox}>
                    <View style={styles.terminHead}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.terminName}>{pay.terminName || `Termin ${pay.terminOrder}`}</Text>
                        <Text style={styles.terminAmount}>
                          Rp {Math.round(pay.amount).toLocaleString('id-ID')}
                        </Text>
                      </View>
                      <View style={[styles.terminBadge, pay.status === 'verified' && styles.terminBadgeOk]}>
                        <Text style={[styles.terminBadgeText, pay.status === 'verified' && { color: '#047857' }]}>
                          {paymentStatusLabel(pay.status)}
                        </Text>
                      </View>
                    </View>

                    {pay.status === 'rejected' && pay.rejectionReason ? (
                      <Text style={styles.terminReject}>Ditolak: {pay.rejectionReason}</Text>
                    ) : null}

                    {pUrl ? (
                      <Pressable onPress={() => setProofViewer(pUrl)} style={{ marginTop: 8 }}>
                        <Image source={{ uri: pUrl }} style={styles.proofThumb} resizeMode="cover" />
                        <Text style={{ fontSize: 11, color: Colors.primaryRed, marginTop: 4, fontWeight: '600' }}>
                          Lihat bukti transfer
                        </Text>
                      </Pressable>
                    ) : null}

                    {canUploadProof(pay) && (
                      <Pressable
                        disabled={uploading}
                        onPress={() => setProofPickerPayment(pay)}
                        style={[styles.dpUploadBtn, { marginTop: 8 }, uploading && { opacity: 0.6 }]}
                      >
                        <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
                        <Text style={styles.dpUploadBtnText}>
                          {uploading ? 'Mengunggah...' : pay.status === 'rejected' ? 'Upload Ulang Bukti' : 'Upload Bukti Transfer'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })
            )}
          </View>
        )}

        <View style={{ marginHorizontal: 20, marginTop: 14 }}>
          <ProjectLogTimeline projectId={p.id} />
        </View>
        </FadeSlideIn>
      </ScrollView>

      <PhotoViewer
        urls={photoUrls ?? []}
        index={viewerIndex ?? 0}
        visible={viewerIndex !== null}
        onClose={() => setViewerIndex(null)}
      />
      <PhotoViewer
        urls={proofViewer ? [proofViewer] : []}
        index={0}
        visible={proofViewer !== null}
        onClose={() => setProofViewer(null)}
      />
      <OptionPickerDialog
        visible={proofPickerPayment !== null}
        title="Upload Bukti Transfer"
        message="Silahkan pilih sumber foto bukti transfer:"
        onClose={() => setProofPickerPayment(null)}
        options={
          proofPickerPayment
            ? [
                {
                  label: 'Kamera',
                  icon: 'camera',
                  onPress: () => setCameraPayment(proofPickerPayment),
                },
                {
                  label: 'Galeri',
                  icon: 'images',
                  onPress: () => void pickProofFromGallery(proofPickerPayment),
                },
              ]
            : []
        }
      />
      <CameraCapture
        visible={cameraPayment !== null}
        remaining={1}
        onClose={() => setCameraPayment(null)}
        onDone={(taken) => {
          const target = cameraPayment;
          if (target && taken[0]?.uri) {
            setPendingProof({ pay: target, uri: taken[0].uri });
          }
        }}
      />
      <ImageConfirmDialog
        visible={pendingProof !== null}
        imageUri={pendingProof?.uri ?? null}
        title="Konfirmasi Bukti Transfer"
        message="Periksa kembali foto bukti transfer sebelum dikirim ke admin."
        confirmText="Kirim Bukti"
        loading={pendingProof !== null && uploadingPaymentId === pendingProof.pay.id}
        onConfirm={() => void confirmProofUpload()}
        onCancel={() => setPendingProof(null)}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundLight,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  muted: {
    color: Colors.textSecondary,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingVertical: 16,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginHorizontal: 20,
    marginTop: 16,
    padding: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.darkNavy,
    marginBottom: 12,
  },
  rabLinkBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  rabLinkText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primaryRed,
  },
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
  unreadBadge: {
    backgroundColor: Colors.primaryRed,
    borderRadius: 12,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  unreadBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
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
  desc: {
    fontSize: 14,
    color: '#000',
    marginTop: 4,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: '#EEE',
    marginVertical: 12,
  },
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
  descLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 4,
  },
  thumb: {
    width: 96,
    height: 96,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  terminBox: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 10,
    marginTop: 10,
  },
  terminHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  terminName: { fontSize: 13, fontWeight: '700', color: Colors.darkNavy },
  terminAmount: { fontSize: 15, fontWeight: '700', color: Colors.primaryRed, marginTop: 2 },
  terminBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  terminBadgeOk: { backgroundColor: '#ECFDF5' },
  terminBadgeText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  terminReject: { fontSize: 11, color: '#B91C1C', marginTop: 6 },
  proofThumb: {
    width: '100%',
    height: 160,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  dpUploadBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primaryRed,
    paddingVertical: 13,
    borderRadius: 12,
  },
  dpUploadBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
