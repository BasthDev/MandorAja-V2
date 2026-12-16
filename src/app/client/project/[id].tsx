import React, { useEffect, useState } from 'react';
import {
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
import { Colors } from '../../../lib/theme';
import type { Project } from '../../../lib/types';
import { PROJECT_STATUS_LABEL } from '../../../lib/types';
import {
  fetchApprovedQuotationForProject,
  fetchProjectPayments,
  getPaymentProofUrl,
  getSignedPhotoUrls,
  submitDpProof,
  type ApprovedQuotation,
  type ProjectPayment,
} from '../../../lib/api';
import GradientHeader from '../../../components/GradientHeader';
import ProjectLogTimeline from '../../../components/ProjectLogTimeline';
import PhotoViewer from '../../../components/PhotoViewer';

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
  const [dpUploading, setDpUploading] = useState(false);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const dpProofPath = payments.find((m) => m.terminOrder === 1)?.proofImagePath ?? null;

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!dpProofPath) {
        if (mounted) setProofUrl(null);
        return;
      }
      const u = await getPaymentProofUrl(dpProofPath);
      if (mounted) setProofUrl(u);
    })();
    return () => {
      mounted = false;
    };
  }, [dpProofPath]);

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
  const dpPayment = payments.find((m) => m.terminOrder === 1) ?? null;

  const pickDpImage = (): Promise<string | null> =>
    new Promise((resolve) => {
      Alert.alert('Upload Bukti Transfer', 'Pilih sumber foto:', [
        {
          text: 'Kamera',
          onPress: async () => {
            const perm = await ImagePicker.requestCameraPermissionsAsync();
            if (!perm.granted) {
              Alert.alert('Izin Diperlukan', 'Izin kamera diperlukan.');
              resolve(null);
              return;
            }
            const res = await ImagePicker.launchCameraAsync({ quality: 0.7 });
            resolve(!res.canceled && res.assets[0] ? res.assets[0].uri : null);
          },
        },
        {
          text: 'Galeri',
          onPress: async () => {
            const res = await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              quality: 0.7,
            });
            resolve(!res.canceled && res.assets[0] ? res.assets[0].uri : null);
          },
        },
        { text: 'Batal', style: 'cancel', onPress: () => resolve(null) },
      ]);
    });

  const handleDpUpload = async () => {
    if (!quotation) return;
    const uri = await pickDpImage();
    if (!uri) return;
    setDpUploading(true);
    try {
      await submitDpProof({
        projectId: p.id,
        quotationId: quotation.id,
        amount: quotation.totalAmount * 0.3,
        imageUri: uri,
      });
      Alert.alert('Terkirim', 'Bukti transfer berhasil diunggah. Menunggu verifikasi admin.');
      loadPayments();
    } catch (e) {
      Alert.alert('Gagal', e instanceof Error ? e.message : 'Gagal mengunggah bukti transfer');
    } finally {
      setDpUploading(false);
    }
  };

  return (
    <View style={styles.container}>
      <GradientHeader
        title={p.title}
        subtitle={subtitle}
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={28} color="#fff" />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll}>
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

        {quotation && (p.status === 'awaiting_dp' || dpPayment) && (
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={styles.cardTitle}>Pembayaran DP (30%)</Text>
            <Text style={{ fontSize: 20, fontWeight: '700', color: Colors.primaryRed, marginTop: 6 }}>
              Rp {Math.round((dpPayment?.amount ?? quotation.totalAmount * 0.3)).toLocaleString('id-ID')}
            </Text>
            <Text style={{ fontSize: 12, color: Colors.textSecondary, marginTop: 4 }}>
              Transfer ke rekening resmi MandorAja, lalu upload bukti transfer di bawah.
            </Text>

            {dpPayment?.status === 'pending_verification' && (
              <View style={styles.dpStatusBox}>
                <Ionicons name="time-outline" size={16} color="#6D28D9" />
                <Text style={styles.dpStatusText}>Bukti terkirim — menunggu verifikasi admin.</Text>
              </View>
            )}
            {dpPayment?.status === 'verified' && (
              <View style={[styles.dpStatusBox, { backgroundColor: '#ECFDF5', borderColor: '#A7F3D0' }]}>
                <Ionicons name="checkmark-circle" size={16} color="#047857" />
                <Text style={[styles.dpStatusText, { color: '#047857' }]}>DP terverifikasi.</Text>
              </View>
            )}
            {dpPayment?.status === 'rejected' && (
              <View style={[styles.dpStatusBox, { backgroundColor: '#FEF2F2', borderColor: '#FECACA' }]}>
                <Ionicons name="close-circle" size={16} color="#B91C1C" />
                <Text style={[styles.dpStatusText, { color: '#B91C1C' }]}>
                  Ditolak{dpPayment.rejectionReason ? `: ${dpPayment.rejectionReason}` : ''} — silakan upload ulang.
                </Text>
              </View>
            )}

            {proofUrl ? (
              <Pressable onPress={() => setProofViewer(proofUrl)} style={{ marginTop: 10 }}>
                <Image source={{ uri: proofUrl }} style={styles.proofThumb} resizeMode="cover" />
                <Text style={{ fontSize: 11, color: Colors.primaryRed, marginTop: 4, fontWeight: '600' }}>
                  Lihat bukti transfer
                </Text>
              </Pressable>
            ) : null}

            {(p.status === 'awaiting_dp' && (!dpPayment || dpPayment.status === 'unpaid' || dpPayment.status === 'rejected')) && (
              <Pressable
                disabled={dpUploading}
                onPress={handleDpUpload}
                style={[styles.dpUploadBtn, dpUploading && { opacity: 0.6 }]}
              >
                <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
                <Text style={styles.dpUploadBtnText}>
                  {dpUploading ? 'Mengunggah...' : dpPayment?.status === 'rejected' ? 'Upload Ulang Bukti' : 'Upload Bukti Transfer'}
                </Text>
              </Pressable>
            )}
          </View>
        )}

        <Pressable
          onPress={() => router.push(`/chat/${p.id}`)}
          style={[styles.card, styles.chatLink, { marginHorizontal: 20, marginTop: 14 }]}
        >
          <View style={styles.chatLinkIcon}>
            <Ionicons name="chatbubbles-outline" size={20} color={Colors.primaryRed} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle}>Diskusi Proyek</Text>
            <Text style={{ fontSize: 12, color: Colors.textSecondary, marginTop: 2 }}>
              Chat langsung dengan mandor terkait proyek ini
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={Colors.textMuted} />
        </Pressable>

        <View style={{ marginHorizontal: 20, marginTop: 14 }}>
          <ProjectLogTimeline projectId={p.id} />
        </View>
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
    </View>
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
  dpStatusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  dpStatusText: { fontSize: 12, fontWeight: '600', color: '#6D28D9', flex: 1 },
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
