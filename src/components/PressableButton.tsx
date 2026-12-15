import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet } from 'react-native';
import { Colors } from '../lib/theme';

interface Props {
  onPress?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  style?: object;
}

export default function PressableButton({ onPress, disabled, children, style }: Props) {
  const [scale] = useState(() => new Animated.Value(1));

  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      onPressIn={() =>
        Animated.timing(scale, {
          toValue: 0.96,
          duration: 110,
          useNativeDriver: true,
        }).start()
      }
      onPressOut={() =>
        Animated.timing(scale, {
          toValue: 1,
          duration: 110,
          useNativeDriver: true,
        }).start()
      }
    >
      <Animated.View
        style={[
          styles.button,
          disabled && styles.disabled,
          style,
          { transform: [{ scale }] },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: Colors.primaryRed,
    borderRadius: 12,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  disabled: {
    opacity: 0.6,
  },
});
