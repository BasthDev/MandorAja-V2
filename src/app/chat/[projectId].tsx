import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import GradientHeader from '../../components/GradientHeader';
import ChatBubble, { type ChatBubbleItem } from '../../components/ChatBubble';
import CameraCapture from '../../components/CameraCapture';
import OptionPickerDialog from '../../components/OptionPickerDialog';
import PhotoViewer from '../../components/PhotoViewer';
import { showPopup } from '../../components/Popup';
import { supabase } from '../../lib/supabase';
import {
  CHAT_PAGE_SIZE,
  fetchChatMessages,
  fetchProjectById,
  getChatImageSignedUrl,
  markChatMessagesSeen,
  peekChatMessages,
  peekProject,
  sendChatImageMessage,
  sendChatMessage,
  type ChatMessage,
} from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { Colors } from '../../lib/theme';
import { PROJECT_STATUS_LABEL, type Project } from '../../lib/types';

type LocalChatMessage = ChatBubbleItem;

interface OutboxEntry {
  id: string;
  messageType: 'text' | 'image';
  content: string;
  localUri?: string;
  createdAt: string;
}

const SEND_TIMEOUT_MS = 15000;

function outboxKey(projectId: string) {
  return `chat-outbox:${projectId}`;
}

/** Cocokkan pesan temp lokal dengan pesan dari server (untuk replace optimistic) */
function isServerMatch(temp: LocalChatMessage, srv: ChatMessage): boolean {
  if (temp.senderId !== srv.senderId) return false;
  if (temp.messageType !== srv.messageType) return false;
  const dt = Math.abs(
    new Date(srv.createdAt).getTime() - new Date(temp.createdAt).getTime(),
  );
  if (dt > 15000) return false;
  if (temp.messageType === 'image') return true;
  return temp.content === srv.content;
}

export default function ChatScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const { session } = useAuth();
  const meId = session?.user.id ?? null;
  const insets = useSafeAreaInsets();
  const [project, setProject] = useState<Project | null>(() =>
    projectId ? peekProject(projectId) : null,
  );
  const [messages, setMessages] = useState<LocalChatMessage[]>(() =>
    projectId ? (peekChatMessages(projectId) ?? []) : [],
  );
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(
    () => !projectId || !peekProject(projectId) || peekChatMessages(projectId) === null,
  );
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMore, setHasMore] = useState(
    () => (projectId ? (peekChatMessages(projectId)?.length ?? 0) >= CHAT_PAGE_SIZE : false),
  );
  const [error, setError] = useState<string | null>(null);
  const [attachVisible, setAttachVisible] = useState(false);
  const [cameraVisible, setCameraVisible] = useState(false);
  const [viewerUri, setViewerUri] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const retriedRef = useRef<Set<string>>(new Set());
  const listRef = useRef<FlatList<LocalChatMessage>>(null);

  // ---------- Outbox (persist pesan gagal/sedang kirim) ----------
  const persistOutbox = useCallback(
    async (list: LocalChatMessage[]) => {
      if (!projectId) return;
      const pending: OutboxEntry[] = list
        .filter((m) => m.status === 'sending' || m.status === 'failed')
        .map((m) => ({
          id: m.id,
          messageType: m.messageType === 'image' ? 'image' : 'text',
          content: m.content,
          localUri: m.localUri,
          createdAt: m.createdAt,
        }));
      try {
        if (pending.length === 0) {
          await AsyncStorage.removeItem(outboxKey(projectId));
        } else {
          await AsyncStorage.setItem(outboxKey(projectId), JSON.stringify(pending));
        }
      } catch {
        // abaikan — outbox best effort
      }
    },
    [projectId],
  );

  const loadOutbox = useCallback(async () => {
    if (!projectId) return;
    try {
      const raw = await AsyncStorage.getItem(outboxKey(projectId));
      if (!raw) return;
      const entries = JSON.parse(raw) as OutboxEntry[];
      const restored: LocalChatMessage[] = entries.map((e) => ({
        id: e.id,
        projectId,
        senderId: meId ?? '',
        senderName: 'Anda',
        messageType: e.messageType,
        content: e.content,
        quotationId: null,
        createdAt: e.createdAt,
        seen: false,
        status: 'failed' as const,
        localUri: e.localUri,
      }));
      if (restored.length > 0) {
        setMessages((prev) => {
          const existing = new Set(prev.map((m) => m.id));
          return [...restored.filter((r) => !existing.has(r.id)), ...prev];
        });
      }
    } catch {
      // abaikan
    }
  }, [projectId, meId]);

  // ---------- Load pesan & project ----------
  const load = useCallback(async () => {
    if (!projectId) return;
    try {
      const [proj, msgs] = await Promise.all([
        fetchProjectById(projectId),
        fetchChatMessages(projectId, { force: true }),
      ]);
      setProject(proj);
      setHasMore(msgs.length >= CHAT_PAGE_SIZE);
      markChatMessagesSeen(projectId);
      setMessages((prev) => {
        const seenIds = new Set<string>();
        const dedupedServer = msgs.filter((m) => {
          if (seenIds.has(m.id)) return false;
          seenIds.add(m.id);
          return true;
        });
        const consumedServerIds = new Set<string>();
        const pendingOptimistic = prev.filter((m) => {
          if (!m.id.startsWith('temp-')) return false;
          const match = dedupedServer.find(
            (srv) => !consumedServerIds.has(srv.id) && isServerMatch(m, srv),
          );
          if (match) {
            consumedServerIds.add(match.id);
            return false;
          }
          return true;
        });
        return [...dedupedServer, ...pendingOptimistic];
      });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat percakapan.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // ---------- Kirim pesan (dengan timeout + status per pesan) ----------
  const deliver = useCallback(
    async (msg: LocalChatMessage) => {
      if (!projectId) return;
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, status: 'sending' as const } : m)),
      );
      let timeoutId: ReturnType<typeof setTimeout> | undefined;
      try {
        const timeout = new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error('Kirim pesan timeout')), SEND_TIMEOUT_MS);
        });
        const sent =
          msg.messageType === 'image'
            ? await Promise.race([
                (async () => {
                  if (!msg.localUri) throw new Error('File gambar tidak ditemukan.');
                  return sendChatImageMessage(projectId, msg.localUri);
                })(),
                timeout,
              ])
            : await Promise.race([sendChatMessage(projectId, msg.content), timeout]);
        retriedRef.current.delete(msg.id);
        setMessages((prev) => {
          const next = [
            ...prev.filter((m) => m.id !== msg.id && m.id !== sent.id),
            { ...sent, localUri: msg.localUri, imageUrl: sent.imageUrl ?? undefined },
          ];
          void persistOutbox(next);
          return next;
        });
      } catch {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, status: 'failed' as const } : m)),
        );
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
        setMessages((prev) => {
          void persistOutbox(prev);
          return prev;
        });
      }
    },
    [projectId, persistOutbox],
  );

  const handleSend = () => {
    const text = input.trim();
    if (!text || !projectId || !meId) return;
    const tempId = `temp-${Date.now()}`;
    const optimistic: LocalChatMessage = {
      id: tempId,
      projectId,
      senderId: meId,
      senderName: 'Anda',
      messageType: 'text',
      content: text,
      quotationId: null,
      createdAt: new Date().toISOString(),
      seen: false,
      status: 'sending',
    };
    setInput('');
    setMessages((prev) => [...prev, optimistic]);
    void deliver(optimistic);
  };

  const handlePickImages = async (uris: string[]) => {
    if (!projectId || !meId || uris.length === 0) return;
    const now = Date.now();
    const optimistics: LocalChatMessage[] = uris.slice(0, 5).map((uri, idx) => ({
      id: `temp-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      projectId,
      senderId: meId,
      senderName: 'Anda',
      messageType: 'image',
      content: '',
      quotationId: null,
      createdAt: new Date(now + idx).toISOString(),
      seen: false,
      status: 'sending',
      localUri: uri,
    }));
    setMessages((prev) => [...prev, ...optimistics]);
    for (const msg of optimistics) {
      void deliver(msg);
    }
  };

  const handleResend = (msg: LocalChatMessage) => {
    retriedRef.current.delete(msg.id);
    void deliver(msg);
  };

  const handleRetryImage = useCallback(async (msg: LocalChatMessage) => {
    if (!msg.content) return;
    const url = await getChatImageSignedUrl(msg.content);
    if (url) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, imageUrl: url } : m)),
      );
    }
  }, []);

  // Auto-retry pesan gagal SEKALI per sesi saat load selesai & app kembali foreground
  const retryFailed = useCallback(() => {
    setMessages((prev) => {
      const targets = prev.filter(
        (m) =>
          (m.status === 'failed' || m.status === 'sending') &&
          m.id.startsWith('temp-') &&
          !retriedRef.current.has(m.id),
      );
      targets.forEach((m) => {
        retriedRef.current.add(m.id);
        void deliver(m);
      });
      return prev;
    });
  }, [deliver]);

  useEffect(() => {
    const boot = setTimeout(() => void load(), 0);
    if (!projectId) {
      return () => clearTimeout(boot);
    }
    const channel = supabase
      .channel(`chat:${projectId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const row = payload.new as Record<string, unknown> | undefined;
          if (!row?.id) {
            void load();
            return;
          }
          const msgType = String(row.message_type ?? 'text');
          let imageUrl: string | null = null;
          if (msgType === 'image' && row.content) {
            const path = String(row.content);
            const msgId = String(row.id);
            void getChatImageSignedUrl(path).then((url) => {
              if (url) {
                setMessages((prev) =>
                  prev.map((m) => (m.id === msgId ? { ...m, imageUrl: url } : m)),
                );
              } else {
                setTimeout(() => {
                  void getChatImageSignedUrl(path).then((retryUrl) => {
                    if (retryUrl) {
                      setMessages((prev) =>
                        prev.map((m) => (m.id === msgId ? { ...m, imageUrl: retryUrl } : m)),
                      );
                    }
                  });
                }, 800);
              }
            });
          }
          const incoming: LocalChatMessage = {
            id: String(row.id),
            projectId: String(row.project_id ?? projectId),
            senderId: String(row.sender_id ?? ''),
            senderName: null,
            messageType: msgType,
            content: String(row.content ?? ''),
            quotationId: row.quotation_id ? String(row.quotation_id) : null,
            createdAt: String(row.created_at ?? new Date().toISOString()),
            seen: Boolean(row.seen),
            imageUrl,
          };
          if (projectId) markChatMessagesSeen(projectId);
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            const matchIdx = prev.findIndex(
              (m) => m.id.startsWith('temp-') && isServerMatch(m, incoming),
            );
            if (matchIdx >= 0) {
              const next = [...prev];
              const previous = next[matchIdx];
              next[matchIdx] = {
                ...incoming,
                localUri: previous.localUri,
                imageUrl: incoming.imageUrl ?? previous.imageUrl,
                senderName: incoming.senderName ?? previous.senderName,
              };
              return next;
            }
            return [...prev, incoming];
          });
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'chat_messages',
          filter: `project_id=eq.${projectId}`,
        },
        (payload) => {
          const row = payload.new as Record<string, unknown> | undefined;
          if (!row?.id) return;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === String(row.id) ? { ...m, seen: Boolean(row.seen) } : m,
            ),
          );
        },
      )
      .subscribe();
    return () => {
      clearTimeout(boot);
      void supabase.removeChannel(channel);
    };
  }, [load, projectId]);

  // Restore outbox setelah meId diketahui + auto-retry saat foreground
  useEffect(() => {
    if (!meId) return;
    const t = setTimeout(() => void loadOutbox(), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meId]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void load();
        retryFailed();
      }
    });
    return () => sub.remove();
  }, [load, retryFailed]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  // Setelah loading selesai → coba kirim ulang pesan pending dari outbox
  useEffect(() => {
    if (!loading) retryFailed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const loadOlder = useCallback(async () => {
    if (!projectId || loadingOlder || !hasMore) return;
    const oldest = messages.find((m) => !m.id.startsWith('temp-'));
    if (!oldest) return;
    setLoadingOlder(true);
    try {
      const older = await fetchChatMessages(projectId, { before: oldest.createdAt });
      setHasMore(older.length >= CHAT_PAGE_SIZE);
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        return [...older.filter((m) => !ids.has(m.id)), ...prev];
      });
    } catch {
      // Halaman yang sudah tampil tetap dipakai.
    } finally {
      setLoadingOlder(false);
    }
  }, [hasMore, loadingOlder, messages, projectId]);

  const allowed =
    !!project && !!meId && (project.clientId === meId || project.mandorId === meId);

  const pickFromGallery = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 5,
        quality: 0.8,
      });
      if (!res.canceled && res.assets.length > 0) {
        void handlePickImages(res.assets.slice(0, 5).map((a) => a.uri));
      }
    } catch (e) {
      showPopup({
        type: 'error',
        title: 'Gagal',
        message: e instanceof Error ? e.message : 'Gagal membuka galeri.',
      });
    }
  };

  // FlatList inverted: data terbaru di index 0 (tampil di bawah)
  const inverted = [...messages].reverse();

  return (
    <View style={styles.container}>
      <GradientHeader
        title="Diskusi Proyek"
        subtitle={project ? `${project.title} • ${PROJECT_STATUS_LABEL[project.status]}` : ''}
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </Pressable>
        }
      />

      {!loading && !allowed ? (
        <View style={styles.center}>
          <Ionicons name="chatbubble-ellipses-outline" size={40} color={Colors.textMuted} />
          <Text style={styles.emptyText}>
            {error ?? 'Anda tidak terlibat dalam proyek ini.'}
          </Text>
          {error ? (
            <Pressable
              onPress={() => {
                setLoading(true);
                setError(null);
                void load();
              }}
              style={styles.retryBtn}
            >
              <Text style={styles.retryBtnText}>Coba Lagi</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          <FlatList
            ref={listRef}
            data={inverted}
            keyExtractor={(m) => m.id}
            inverted
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  void load().finally(() => setRefreshing(false));
                }}
              />
            }
            contentContainerStyle={styles.listContent}
            onEndReached={() => {
              if (!loading && !loadingOlder) void loadOlder();
            }}
            onEndReachedThreshold={0.3}
            ListFooterComponent={
              loadingOlder ? (
                <ActivityIndicator color={Colors.primaryRed} style={styles.olderSpinner} />
              ) : undefined
            }
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  Belum ada pesan. Kirim pesan pertama Anda di sini.
                </Text>
              </View>
            }
            renderItem={({ item, index }) => {
              const mine = item.senderId === meId;
              const prevChronologicalSenderId = inverted[index + 1]?.senderId;
              const isFirstInGroup = prevChronologicalSenderId !== item.senderId;
              return (
                <View>
                  <ChatBubble
                    item={item}
                    mine={mine}
                    isFirstInGroup={isFirstInGroup}
                    onPressImage={(uri) => setViewerUri(uri)}
                    onRetryImage={(m) => void handleRetryImage(m)}
                  />
                  {item.status === 'failed' && (
                    <Pressable
                      onPress={() => handleResend(item)}
                      style={styles.resendRow}
                    >
                      <Ionicons name="alert-circle" size={14} color={Colors.primaryRed} />
                      <Text style={styles.resendText}>Gagal terkirim • Ketuk untuk kirim ulang</Text>
                    </Pressable>
                  )}
                </View>
              );
            }}
          />

          <View style={[styles.composer, { paddingBottom: insets.bottom + 16 }]}>
            <Pressable
              onPress={() => setAttachVisible(true)}
              style={styles.attachBtn}
            >
              <Ionicons name="image-outline" size={22} color={Colors.darkNavy} />
            </Pressable>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Tulis pesan..."
              placeholderTextColor={Colors.textMuted}
              multiline
              maxLength={3000}
            />
            <Pressable
              onPress={handleSend}
              disabled={!input.trim()}
              style={[styles.sendBtn, !input.trim() && styles.sendBtnDisabled]}
            >
              <Ionicons name="send" size={18} color="#fff" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}

      <OptionPickerDialog
        visible={attachVisible}
        title="Kirim Gambar"
        message="Pilih sumber gambar:"
        onClose={() => setAttachVisible(false)}
        options={[
          { label: 'Kamera', icon: 'camera', onPress: () => setCameraVisible(true) },
          { label: 'Galeri', icon: 'images', onPress: () => void pickFromGallery() },
        ]}
      />

      <CameraCapture
        visible={cameraVisible}
        remaining={5}
        onClose={() => setCameraVisible(false)}
        onDone={(taken) => {
          if (taken.length > 0) {
            void handlePickImages(taken.map((p) => p.uri));
          }
        }}
      />

      <PhotoViewer
        urls={viewerUri ? [viewerUri] : []}
        index={0}
        visible={Boolean(viewerUri)}
        onClose={() => setViewerUri(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.backgroundLight },
  flex: { flex: 1 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  retryBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.primaryRed,
  },
  retryBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  emptyText: { color: Colors.textSecondary, fontSize: 13, textAlign: 'center' },
  listContent: { paddingHorizontal: 14, paddingVertical: 12 },
  olderSpinner: { marginVertical: 8 },
  emptyWrap: { paddingVertical: 40, alignItems: 'center' },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 4,
    marginTop: 2,
    marginBottom: 6,
    paddingHorizontal: 6,
  },
  resendText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primaryRed,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: Colors.borderCard,
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 14,
    color: '#1B263B',
    backgroundColor: Colors.backgroundLight,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { backgroundColor: Colors.borderLight },
});
