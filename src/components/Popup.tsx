import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../lib/theme';

export type PopupType = 'success' | 'error' | 'info';

interface PopupItem {
  id: number;
  type: PopupType;
  title: string;
  message: string;
}

let pushPopup: ((item: Omit<PopupItem, 'id'>) => void) | null = null;
let nextId = 1;

/** Tampilkan popup notifikasi (tanpa tombol, auto-dismiss). */
export function showPopup(opts: { type?: PopupType; title?: string; message: string }) {
  pushPopup?.({
    type: opts.type ?? 'info',
    title: opts.title ?? '',
    message: opts.message,
  });
}

const TYPE_STYLE: Record<PopupType, { icon: keyof typeof Ionicons.glyphMap; bg: string }> = {
  success: { icon: 'checkmark-circle', bg: '#047857' },
  error: { icon: 'alert-circle', bg: '#B91C1C' },
  info: { icon: 'information-circle', bg: Colors.darkNavy },
};

const AUTO_DISMISS_MS = 2000;

function PopupToast({ item, onDone }: { item: PopupItem; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(-16));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();

    timer.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: -12, duration: 200, useNativeDriver: true }),
      ]).start(() => onDone());
    }, AUTO_DISMISS_MS);

    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const style = TYPE_STYLE[item.type];

  return (
    <Animated.View
      style={[
        styles.toast,
        { backgroundColor: style.bg, top: insets.top + 8, opacity, transform: [{ translateY }] },
      ]}
      pointerEvents="none"
    >
      <Ionicons name={style.icon} size={20} color="#fff" />
      <View style={styles.textWrap}>
        {item.title ? <Text style={styles.title}>{item.title}</Text> : null}
        <Text style={styles.message}>{item.message}</Text>
      </View>
    </Animated.View>
  );
}

/** Host popup — mount sekali di root layout. */
export default function PopupHost() {
  const [items, setItems] = useState<PopupItem[]>([]);

  useEffect(() => {
    pushPopup = (item) => {
      const id = nextId++;
      setItems((prev) => [...prev.slice(-2), { ...item, id }]);
    };
    return () => {
      pushPopup = null;
    };
  }, []);

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {items.map((item) => (
        <PopupToast
          key={item.id}
          item={item}
          onDone={() => setItems((prev) => prev.filter((p) => p.id !== item.id))}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  textWrap: { flex: 1 },
  title: { color: '#fff', fontSize: 13, fontWeight: '800' },
  message: { color: 'rgba(255,255,255,0.95)', fontSize: 13, marginTop: 1 },
});
