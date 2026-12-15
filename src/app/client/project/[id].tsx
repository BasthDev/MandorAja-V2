import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { getSignedPhotoUrls } from '../../../lib/api';
import GradientHeader from '../../../components/GradientHeader';

const { width: SCREEN_W } = Dimensions.get('window');

export default function ProjectDetailScreen() {
  const params = useLocalSearchParams<{ id: string; data?: string }>();
  const project: Project | null = params.data
    ? (JSON.parse(params.data) as Project)
    : null;

  const [photoUrls, setPhotoUrls] = useState<string[] | null>(null);
  const [currentPage, setCurrentPage] = useState(0);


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
