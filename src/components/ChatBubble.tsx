import React, { memo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { Colors } from '../lib/theme';
import type { ChatMessage } from '../lib/api';

function formatTime(iso: string): string {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export interface ChatBubbleProps {
    item: ChatMessage;
    mine: boolean;
    isFirstInGroup: boolean;
}

const ChatBubble = memo(function ChatBubble({ item, mine, isFirstInGroup }: ChatBubbleProps) {
    const bubbleBg = mine ? Colors.primaryRed : '#FFFFFF';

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
                    isFirstInGroup && (mine ? styles.tailCornerMine : styles.tailCornerOther),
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

                {!mine && item.senderName ? (
                    <Text style={styles.senderName} numberOfLines={1}>
                        {item.senderName}
                    </Text>
                ) : null}

                <Text style={[styles.msgText, mine && styles.msgTextMine]}>
                    {item.content}
                    <Text style={styles.timeSpacer}>{'          '}</Text>
                </Text>

                <Text style={[styles.msgTime, mine && styles.msgTimeMine]}>
                    {formatTime(item.createdAt)}
                </Text>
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
    timeSpacer: {
        fontSize: 10,
        color: 'transparent',
    },
    msgTime: {
        position: 'absolute',
        right: 9,
        bottom: 4,
        fontSize: 10,
        color: Colors.textMuted,
    },
    msgTimeMine: {
        color: 'rgba(255,255,255,0.78)',
    },
});