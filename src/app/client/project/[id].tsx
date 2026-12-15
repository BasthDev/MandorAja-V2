import React, { useEffect, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../../lib/theme';
import type { Project } from '../../../lib/types';
import { PROJECT_STATUS_LABEL } from '../../../lib/types';
import {
  fetchApprovedQuotationForProject,
  getSignedPhotoUrls,
  type ApprovedQuotation,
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
  const [quotation, setQuotation] = useState<ApprovedQuotation | null>(null);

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

  const p = project;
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
});
