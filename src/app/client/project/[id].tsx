import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Carousel } from 'react-native-reanimated-carousel';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../../lib/theme';
import type { Project } from '../../../lib/types';
import { PROJECT_STATUS_LABEL } from '../../../lib/types';
import {
  approveQuotation,
  fetchApprovedQuotationForProject,
  getSignedPhotoUrls,
  type ApprovedQuotation,
} from '../../../lib/api';
import GradientHeader from '../../../components/GradientHeader';
import ProjectLogTimeline from '../../../components/ProjectLogTimeline';

const { width: SCREEN_W } = Dimensions.get('window');

export default function ProjectDetailScreen() {
  const params = useLocalSearchParams<{ id: string; data?: string }>();
  const project: Project | null = params.data
    ? (JSON.parse(params.data) as Project)
    : null;

  const [photoUrls, setPhotoUrls] = useState<string[] | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [projectState, setProjectState] = useState<Project | null>(project);
  const [quotation, setQuotation] = useState<ApprovedQuotation | null>(null);
  const [approving, setApproving] = useState(false);

  useEffect(() => {
    if (!project?.id) return;
    fetchApprovedQuotationForProject(project.id).then(setQuotation);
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

  const p = projectState ?? project!;
  const subtitle = `${p.category} • ${PROJECT_STATUS_LABEL[p.status] ?? p.status}`;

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
        {p.photoPaths.length > 0 ? (
          photoUrls === null ? (
            <View style={styles.photoLoading}>
              <ActivityIndicator size="large" color={Colors.primaryRed} />
            </View>
          ) : photoUrls.length > 0 ? (
            <View>
              <Carousel
                style={{ width: SCREEN_W, height: 210 }}
                itemSize={SCREEN_W}
                data={photoUrls}
                renderItem={({ item }) => (
                  <View style={styles.photoPage}>
                    <Image source={{ uri: item }} style={styles.photo} resizeMode="cover" />
                  </View>
                )}
                onSnapToItem={setCurrentPage}
              />
              <View style={styles.dots}>
                {photoUrls.map((_, i) => (
                  <View
                    key={i}
                    style={[styles.dot, i === currentPage && styles.dotActive]}
                  />
                ))}
              </View>
            </View>
          ) : null
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Detail Pekerjaan</Text>
          <Text style={styles.desc}>{p.description}</Text>
          <View style={styles.divider} />
          <Text style={styles.cardSub}>Alamat Lokasi</Text>
          <Text style={styles.addr}>{p.address}</Text>
          <Text style={styles.coords}>
            Koordinat: {p.latitude.toFixed(5)}, {p.longitude.toFixed(5)}
          </Text>
        </View>

        {quotation && (
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={styles.cardTitle}>Penawaran RAB Resmi</Text>
            {quotation.items.map((item, idx) => (
              <View key={idx} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
                <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.darkNavy }}>
                  {item.description}
                </Text>
                <Text style={{ fontSize: 12, color: Colors.textSecondary }}>
                  {item.volume} {item.unit} • Rp {Math.round(item.total_price).toLocaleString('id-ID')}
                </Text>
              </View>
            ))}
            <View style={{ marginTop: 12, gap: 4 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: Colors.textSecondary }}>Subtotal Pekerjaan:</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.darkNavy }}>
                  Rp {Math.round(quotation.baseAmount).toLocaleString('id-ID')}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: Colors.textSecondary }}>Biaya Jasa:</Text>
                <Text style={{ fontSize: 13, fontWeight: '600', color: Colors.darkNavy }}>
                  Rp {Math.round(quotation.serviceFee).toLocaleString('id-ID')}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                <Text style={{ fontSize: 14, fontWeight: '600', color: Colors.textSecondary }}>
                  Total Penawaran:
                </Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: Colors.primaryRed }}>
                  Rp {Math.round(quotation.totalAmount).toLocaleString('id-ID')}
                </Text>
              </View>
            </View>
            {p.status === 'negotiating' && (
              <Pressable
                disabled={approving}
                onPress={async () => {
                  setApproving(true);
                  try {
                    await approveQuotation(quotation.id, p.id);
                    setProjectState((prev) =>
                      prev ? { ...prev, status: 'awaiting_dp' } : { ...p, status: 'awaiting_dp' },
                    );
                    Alert.alert('Berhasil', 'RAB disetujui! Silakan lanjutkan pembayaran DP.');
                  } catch (e) {
                    Alert.alert('Gagal', e instanceof Error ? e.message : 'Gagal menyetujui RAB');
                  } finally {
                    setApproving(false);
                  }
                }}
                style={{
                  backgroundColor: Colors.primaryRed,
                  paddingVertical: 12,
                  borderRadius: 10,
                  alignItems: 'center',
                  marginTop: 14,
                  opacity: approving ? 0.6 : 1,
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>
                  {approving ? 'Memproses...' : 'Setujui RAB'}
                </Text>
              </Pressable>
            )}
            {p.status === 'awaiting_dp' && (
              <View
                style={{
                  marginTop: 14,
                  padding: 12,
                  borderRadius: 10,
                  backgroundColor: '#F5F3FF',
                  borderWidth: 1,
                  borderColor: '#DDD6FE',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#5B21B6' }}>
                  Menunggu Pembayaran DP (30%)
                </Text>
                <Text style={{ fontSize: 12, color: '#6D28D9', marginTop: 4 }}>
                  Nominal DP: Rp {Math.round(quotation.totalAmount * 0.3).toLocaleString('id-ID')}.
                  Setelah transfer, Admin akan memverifikasi agar pengerjaan segera dimulai.
                </Text>
              </View>
            )}
          </View>
        )}

        <View style={{ marginTop: 14 }}>
          <ProjectLogTimeline projectId={p.id} />
        </View>
      </ScrollView>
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
  photoLoading: {
    height: 210,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPage: {
    width: SCREEN_W,
    paddingHorizontal: 20,
    height: 210,
  },
  photo: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 10,
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#D1D5DB',
  },
  dotActive: {
    width: 18,
    backgroundColor: Colors.primaryRed,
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
  },
  desc: {
    fontSize: 14,
    color: '#000',
    marginTop: 8,
    lineHeight: 20,
  },
  divider: {
    height: 1,
    backgroundColor: '#EEE',
    marginVertical: 16,
  },
  cardSub: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.darkNavy,
  },
  addr: {
    fontSize: 14,
    color: '#000',
    marginTop: 4,
  },
  coords: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 8,
  },
});
