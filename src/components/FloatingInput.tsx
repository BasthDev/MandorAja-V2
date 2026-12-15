import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../lib/theme';

interface Props extends React.ComponentProps<typeof TextInput> {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

/// TextInput dengan floating label — label naik ke atas saat focus/terisi,
/// meniru InputDecoration Flutter (fill putih, radius 12, border #E0E4EA).
export default function FloatingInput({
  label,
  icon,
  value,
  style,
  placeholder,
  onFocus,
  onBlur,
  onChangeText,
  ...props
}: Props) {
  const [focused, setFocused] = useState(false);
  const [progress] = useState(() => new Animated.Value(0));

  const hasValue = typeof value === 'string' && value.length > 0;
  const floated = focused || hasValue;

  const animate = (to: number) => {
    Animated.timing(progress, {
      toValue: to,
      duration: 150,
      useNativeDriver: false,
    }).start();
  };

  // Label tetap floated jika input sudah terisi saat mount (mis. kembali ke form)
  useEffect(() => {
    if (typeof value === 'string' && value.length > 0) animate(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const labelTop = progress.interpolate({ inputRange: [0, 1], outputRange: [20, 4] });
  const labelSize = progress.interpolate({ inputRange: [0, 1], outputRange: [15, 11] });

  return (
    <View style={[styles.wrap, focused && styles.wrapFocused]}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={20} color={focused ? Colors.primaryRed : Colors.textSecondary} />
      </View>
      <TextInput
        value={value}
        onFocus={(e) => {
          setFocused(true);
          animate(1);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          animate(typeof value === 'string' && value.length > 0 ? 1 : 0);
          onBlur?.(e);
        }}
        onChangeText={(t) => {
          if (!focused && t.length > 0) animate(1);
          if (focused && t.length === 0) animate(0);
          onChangeText?.(t);
        }}
        placeholder={floated ? placeholder : undefined}
        placeholderTextColor={Colors.textSecondary}
        style={[styles.input, style]}
        {...props}
      />
      <Animated.Text
        style={[
          styles.label,
          {
            top: labelTop,
            fontSize: labelSize,
            color: focused ? Colors.primaryRed : Colors.textSecondary,
          },
        ]}
        pointerEvents="none"
      >
        {label}
      </Animated.Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E0E4EA',
    borderRadius: 12,
    height: 56,
  },
  wrapFocused: {
    borderColor: Colors.primaryRed,
  },
  icon: {
    paddingLeft: 14,
  },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 18,
    paddingBottom: 6,
    fontSize: 15,
    color: Colors.darkNavy,
  },
  label: {
    position: 'absolute',
    left: 46,
    fontWeight: '400',
  },
});
