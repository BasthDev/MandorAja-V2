import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GradientHeader from '../../components/GradientHeader';
import { supabase } from '../../lib/supabase';
import {
  fetchChatMessages,
  fetchProjectById,
  sendChatMessage,
  type ChatMessage,
} from '../../lib/api';
import { Colors } from '../../lib/theme';
import { PROJECT_STATUS_LABEL, type Project } from '../../lib/types';

function formatTime(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function ChatScreen() {
  const { projectId } = useLocalSearchParams<{ projectId: string }>();
  const insets = useSafeAreaInsets();
  const [project, setProject] = useState<Project | null>(null);
  const [meId, setMeId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const load = useCallback(async () => {
    if (!projectId) return;
    try {
      const { data } = await supabase.auth.getUser();
      const uid = data.user?.id ?? null;
      setMeId(uid);

      const [proj, msgs] = await Promise.all([
        fetchProjectById(projectId),
        fetchChatMessages(projectId),
      ]);
      setProject(proj);
      setMessages(msgs);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat percakapan.');
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  // Initial load + Supabase Realtime subscription (postgres_changes INSERT).
  // Butuh migrasi 014: chat_messages masuk publication supabase_realtime.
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
        () => void load(),
      )
      .subscribe();
    return () => {
      clearTimeout(boot);
      void supabase.removeChannel(channel);
    };
  }, [load, projectId]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || !projectId || sending) return;
    setSending(true);
    setInput('');
    try {
      await sendChatMessage(projectId, text);
      await load();
    } catch (e) {
      setInput(text);
      setError(e instanceof Error ? e.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  const allowed =
    !!project && !!meId && (project.clientId === meId || project.mandorId === meId);

  // FlatList inverted: data terbaru di index 0 (tampil di bawah)
  const inverted = [...messages].reverse();

  return (
    <View style={styles.container}>
      <GradientHeader
        title="Diskusi Proyek"
        subtitle={project ? `${project.title} • ${PROJECT_STATUS_LABEL[project.status]}` : 'Memuat...'}
        leading={
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={24} color="#fff" />
          </Pressable>
        }
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={Colors.primaryRed} />
        </View>
      ) : !allowed ? (
        <View style={styles.center}>
          <Ionicons name="chatbubble-ellipses-outline" size={40} color={Colors.textMuted} />
          <Text style={styles.emptyText}>
            {error ?? 'Anda tidak terlibat dalam proyek ini.'}
          </Text>
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={0}
        >
          <FlatList
            ref={listRef}
            data={inverted}
            keyExtractor={(m) => m.id}
            inverted
            contentContainerStyle={styles.listContent}
            onContentSizeChange={() => listRef.current?.scrollToOffset({ offset: 0, animated: false })}
            ListEmptyComponent={
              <View style={styles.emptyWrap}>
                <Text style={styles.emptyText}>
                  Belum ada pesan. Sapa mandor/client Anda di sini.
                </Text>
              </View>
            }
            renderItem={({ item }) => {
              const mine = item.senderId === meId;
              return (
                <View style={[styles.msgRow, mine && styles.msgRowMine]}>
                  <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleOther]}>
                    {!mine && item.senderName ? (
                      <Text style={styles.senderName}>{item.senderName}</Text>
                    ) : null}
                    <Text style={[styles.msgText, mine && styles.msgTextMine]}>
                      {item.content}
                    </Text>
                    <Text style={[styles.msgTime, mine && styles.msgTimeMine]}>
                      {formatTime(item.createdAt)}
                    </Text>
                  </View>
                </View>
              );
            }}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={[styles.composer, { paddingBottom: insets.bottom + 8 }]}>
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
              disabled={!input.trim() || sending}
              style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Ionicons name="send" size={18} color="#fff" />
              )}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.backgroundLight },
  flex: { flex: 1 },
  backBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  emptyText: { color: Colors.textSecondary, fontSize: 13, textAlign: 'center' },
  listContent: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  emptyWrap: { paddingVertical: 40, alignItems: 'center' },
  msgRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  msgRowMine: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '78%',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 3,
  },
  bubbleMine: {
    backgroundColor: Colors.primaryRed,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: Colors.borderCard,
    borderBottomLeftRadius: 4,
  },
  senderName: { fontSize: 11, fontWeight: '700', color: Colors.primaryRed },
  msgText: { fontSize: 14, color: '#1B263B', lineHeight: 20 },
  msgTextMine: { color: '#fff' },
  msgTime: { fontSize: 10, color: Colors.textMuted, alignSelf: 'flex-end' },
  msgTimeMine: { color: 'rgba(255,255,255,0.75)' },
  errorText: {
    color: Colors.primaryRed,
    fontSize: 12,
    textAlign: 'center',
    paddingHorizontal: 16,
    paddingBottom: 4,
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
