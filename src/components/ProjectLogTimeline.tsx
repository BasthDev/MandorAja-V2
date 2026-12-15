import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../lib/theme';
import { fetchDailyLogs, getProfileNames, getSignedPhotoUrls } from '../lib/api';

interface LogEntry {
  id: string;
  progressPercent: number;
  notes: string;
  mandorName: string;
  createdAt: string;
  photoUrls: string[];
}

const { width: SCREEN_W } = Dimensions.get('window');

function formatDate(raw: string): string {
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ProjectLogTimeline({ projectId }: { projectId: string }) {
  const [logs, setLogs] = useState<LogEntry[] | null>(null);
  const [viewer, setViewer] = useState<{ urls: string[]; index: number } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const raw = await fetchDailyLogs(projectId);
        const names = await getProfileNames(
          [...new Set(raw.map((l) => l.mandorId).filter((x): x is string => !!x))],
        );
        const allPaths = raw.flatMap((l) => l.photoPaths);
        const signed = await getSignedPhotoUrls(allPaths);
        const urlByPath = new Map(allPaths.map((p, i) => [p, signed[i]]));

        if (!mounted) return;
        // urutkan terbaru di atas (progress desc → created desc)
        setLogs(
          raw.map((l) => ({
            id: l.id,
            progressPercent: l.progressPercent,
            notes: l.notes,
            mandorName: l.mandorId ? names[l.mandorId] ?? 'Mandor' : 'Mandor',
            createdAt: l.createdAt,
            photoUrls: l.photoPaths.map((p) => urlByPath.get(p)).filter((u): u is string => !!u),
          })),
        );
      } catch {
        if (mounted) setLogs([]);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [projectId]);

  if (logs === null) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="small" color={Colors.primaryRed} />
      </View>
    );
  }
  if (logs.length === 0) return null;

  return (
    <View>
      <Text style={styles.sectionTitle}>Riwayat Laporan</Text>
      <View style={styles.card}>
        {logs.map((log, i) => {
          const isLatest = i === 0;
          const isLast = i === logs.length - 1;
          return (
            <View key={log.id} style={styles.item}>
              <View style={styles.rail}>
                <View style={[styles.ring, isLatest && styles.ringActive]}>
                  <View style={[styles.dot, isLatest && styles.dotActive]} />
                </View>
                {!isLast ? <View style={styles.line} /> : null}
              </View>

              <View style={[styles.content, !isLast && styles.contentBorder]}>
                <View style={styles.headRow}>
                  <View style={[styles.progressBadge, isLatest && styles.progressBadgeActive]}>
                    <Text style={[styles.progressText, isLatest && styles.progressTextActive]}>
                      {log.progressPercent}%
                    </Text>
                  </View>
                  <Text style={styles.logTitle}>Laporan Progress</Text>
                </View>

                <Text style={styles.notes}>{log.notes}</Text>

                {log.photoUrls.length > 0 ? (
                  <View style={styles.photoRow}>
                    {log.photoUrls.map((uri, pi) => (
                      <Pressable
                        key={pi}
                        onPress={() => setViewer({ urls: log.photoUrls, index: pi })}
                      >
                        <Image source={{ uri }} style={styles.thumb} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <View style={styles.metaRow}>
                  <Text style={[styles.actor, isLatest && { color: Colors.primaryRed }]}>
                    oleh {log.mandorName}
                  </Text>
                  <Text style={styles.sep}>·</Text>
                  <Text style={styles.date}>{formatDate(log.createdAt)}</Text>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <Modal
        visible={viewer !== null}
        transparent={false}
        animationType="fade"
        onRequestClose={() => setViewer(null)}
      >
        <View style={styles.viewerBg}>
          <Pressable style={styles.viewerClose} onPress={() => setViewer(null)}>
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
          {viewer ? (
            <FlatList
              data={viewer.urls}
              keyExtractor={(u) => u}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialScrollIndex={viewer.index}
              getItemLayout={(_, i) => ({
                length: SCREEN_W,
                offset: SCREEN_W * i,
                index: i,
              })}
              renderItem={({ item }) => (
                <View style={{ width: SCREEN_W, flex: 1, justifyContent: 'center' }}>
                  <Image
                    source={{ uri: item }}
                    style={styles.viewerImage}
                    resizeMode="contain"
                  />
                </View>
              )}
            />
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.darkNavy,
    marginBottom: 10,
  },
  loading: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderCard,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  rail: {
    width: 24,
    alignItems: 'center',
    marginRight: 10,
  },
  ring: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  ringActive: {
    backgroundColor: '#FEE2E2',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D1D5DB',
  },
  dotActive: {
    backgroundColor: Colors.primaryRed,
  },
  line: {
    flex: 1,
    width: 1.5,
    backgroundColor: Colors.borderLight,
    marginTop: 3,
    marginBottom: 2,
  },
  content: {
    flex: 1,
    paddingBottom: 14,
  },
  contentBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.borderLight,
    marginBottom: 4,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressBadge: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  progressBadgeActive: {
    backgroundColor: '#FEE2E2',
  },
  progressText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  progressTextActive: {
    color: Colors.primaryRed,
  },
  logTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.darkNavy,
  },
  notes: {
    fontSize: 13,
    color: '#374151',
    lineHeight: 19,
    marginTop: 6,
  },
  photoRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: '#F3F4F6',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 5,
    marginTop: 8,
  },
  actor: {
    fontSize: 12,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  sep: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  date: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  viewerBg: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
  },
  viewerClose: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    width: '100%',
    height: '100%',
  },
});
