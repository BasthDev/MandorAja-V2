import React, { memo } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '../lib/theme';
import type { ChatMessage } from '../lib/api';

export interface ChatBubbleItem extends ChatMessage {
  status?: 'sending' | 'failed';
  /** URI lokal untuk gambar yang masih pending/gagal (sebelum ter-upload) */
  localUri?: string;
}

function formatTime(iso: string): string {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export interface ChatBubbleProps {
    item: ChatBubbleItem;
    mine: boolean;
    isFirstInGroup: boolean;
    onPressImage?: (uri: string) => void;
    onRetryImage?: (item: ChatBubbleItem) => void;
}

const ChatBubble = memo(function ChatBubble({
    item,
    mine,
    isFirstInGroup,
    onPressImage,
    onRetryImage,
}: ChatBubbleProps) {
    const bubbleBg = mine ? Colors.primaryRed : '#FFFFFF';
    const isImage = item.messageType === 'image';
    const imageUri = item.imageUrl ?? item.localUri ?? null;
    const sending = item.status === 'sending';
    const seenTick = mine && !sending ? (
        <Ionicons
            name={item.seen ? 'checkmark-done' : 'checkmark'}
            size={13}
            color={item.seen ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.55)'}
            style={{ marginLeft: 3 }}
        />
    ) : null;

    return (
        <View
            style={[
                styles.row,
                mine ? styles.rowMine : styles.rowOther,
                { marginTop: isFirstInGroup ? 10 : 3 },
            ]}
        >
            <View
                style={[
                    styles.bubble,
                    { backgroundColor: bubbleBg },
                    mine ? styles.bubbleMine : styles.bubbleOther,
                    isImage && styles.bubbleImage,
                    isFirstInGroup && (mine ? styles.tailCornerMine : styles.tailCornerOther),
                    sending && styles.bubbleSending,
                ]}
            >
                {isFirstInGroup && (
                    <View
                        style={[
                            styles.tailWrap,
                            mine ? styles.tailMine : styles.tailOther,
                        ]}
                        pointerEvents="none"
                    >
                        <Svg width={10} height={12} viewBox="0 0 10 12">
                            {mine ? (
                                <Path d="M0 0 H10 C5 1.5 2.5 5.5 0 12 Z" fill={bubbleBg} />
                            ) : (
                                <Path d="M10 0 H0 C5 1.5 7.5 5.5 10 12 Z" fill={bubbleBg} />
                            )}
                        </Svg>
                    </View>
                )}

                {!mine && item.senderName && !isImage ? (
                    <Text style={styles.senderName} numberOfLines={1}>
                        {item.senderName}
                    </Text>
                ) : null}

                {isImage ? (
                    <View>
                        {imageUri ? (
                            <Pressable
                                disabled={sending || !onPressImage}
                                onPress={() => onPressImage?.(imageUri)}
                            >
                                <Image source={{ uri: imageUri }} style={styles.chatImage} resizeMode="cover" />
                            </Pressable>
                        ) : item.imageUrl === null && !sending ? (
                            <Pressable
                                onPress={() => onRetryImage?.(item)}
                                style={[styles.chatImage, styles.chatImagePlaceholder]}
                            >
                                <Ionicons name="refresh-outline" size={22} color={Colors.primaryRed} />
                                <Text style={styles.retryImageText}>Muat ulang foto</Text>
                            </Pressable>
                        ) : (
                            <View style={[styles.chatImage, styles.chatImagePlaceholder]}>
                                <ActivityIndicator size="small" color={Colors.primaryRed} />
                            </View>
                        )}
                        {sending ? (
                            <View style={styles.sendingOverlay}>
                                <ActivityIndicator size="small" color="#fff" />
                            </View>
                        ) : null}
                        <View style={styles.imageTimeRow}>
                            <Text style={[styles.msgTime, mine && styles.msgTimeMine, styles.imageTime]}>
                                {formatTime(item.createdAt)}
                            </Text>
                            {seenTick}
                        </View>
                    </View>
                ) : (
                    <>
                        <Text style={[styles.msgText, mine && styles.msgTextMine]}>
                            {item.content}
                        </Text>
                        <View style={styles.timeRow}>
                            <Text style={[styles.msgTime, mine && styles.msgTimeMine]}>
                                {formatTime(item.createdAt)}
                            </Text>
                            {sending ? (
                                <ActivityIndicator
                                    size={10}
                                    color={mine ? 'rgba(255,255,255,0.85)' : Colors.primaryRed}
                                    style={{ marginLeft: 4 }}
                                />
                            ) : (
                                seenTick
                            )}
                        </View>
                    </>
                )}
            </View>
        </View>
    );
});

export default ChatBubble;

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        paddingHorizontal: 6,
    },
    rowMine: {
        justifyContent: 'flex-end',
    },
    rowOther: {
        justifyContent: 'flex-start',
    },
    bubble: {
        maxWidth: '78%',
        borderRadius: 12,
        paddingHorizontal: 11,
        paddingTop: 6,
        paddingBottom: 7,
        position: 'relative',
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.06,
                shadowRadius: 1.5,
            },
            android: {
                elevation: 1,
            },
        }),
    },
    bubbleImage: {
        padding: 4,
    },
    bubbleSending: {
        opacity: 0.75,
    },
    bubbleMine: {
        marginRight: 8,
    },
    bubbleOther: {
        marginLeft: 8,
    },
    tailCornerMine: {
        borderTopRightRadius: 0,
    },
    tailCornerOther: {
        borderTopLeftRadius: 0,
    },
    tailWrap: {
        position: 'absolute',
        top: 0,
    },
    tailMine: {
        right: -9,
    },
    tailOther: {
        left: -9,
    },
    senderName: {
        fontSize: 11,
        fontWeight: '700',
        color: Colors.primaryRed,
        marginBottom: 2,
    },
    msgText: {
        fontSize: 14,
        lineHeight: 19,
        color: '#1B263B',
    },
    msgTextMine: {
        color: '#FFFFFF',
    },
    timeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-end',
        marginTop: 3,
    },
    msgTime: {
        fontSize: 10,
        color: Colors.textMuted,
    },
    msgTimeMine: {
        color: 'rgba(255,255,255,0.78)',
    },
    chatImage: {
        width: 200,
        height: 150,
        borderRadius: 8,
    },
    chatImagePlaceholder: {
        backgroundColor: 'rgba(0,0,0,0.06)',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
    },
    retryImageText: {
        fontSize: 11,
        fontWeight: '600',
        color: Colors.primaryRed,
    },
    sendingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.25)',
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    imageTimeRow: {
        alignItems: 'flex-end',
        marginTop: 2,
    },
    imageTime: {
        backgroundColor: 'rgba(0,0,0,0.35)',
        color: '#fff',
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 6,
        overflow: 'hidden',
    },
});
