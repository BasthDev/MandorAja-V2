import React, { useEffect } from 'react';
import {
  LayoutChangeEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Colors } from '../lib/theme';

export type MorphButtonState = 'idle' | 'loading' | 'success';

interface Props {
  state: MorphButtonState;
  idleText: string;
  successText?: string;
  onPress?: () => void;
  disabled?: boolean;
  height?: number;
  idleColor?: string;
  successColor?: string;
  style?: StyleProp<ViewStyle>;
}

const MORPH_EASING = Easing.bezier(0.4, 0, 0.2, 1);

export default function MorphingLoadingButton({
  state,
  idleText,
  successText = 'Selesai',
  onPress,
  disabled = false,
  height = 48,
  idleColor = Colors.primaryRed,
  successColor = '#16A34A',
  style,
}: Props) {
  const containerWidth = useSharedValue(0);
  const morphProgress = useSharedValue(0); // 0 = full width, 1 = 1:1 circle
  const colorProgress = useSharedValue(0); // 0 = idleColor, 1 = successColor
  const pressScale = useSharedValue(1);

  const idleOpacity = useSharedValue(1);
  const spinnerOpacity = useSharedValue(0);
  const successOpacity = useSharedValue(0);
  const spinDeg = useSharedValue(0);

  useEffect(() => {
    if (state === 'loading') {
      morphProgress.value = withTiming(1, { duration: 260, easing: MORPH_EASING });
      colorProgress.value = withTiming(0, { duration: 180 });

      idleOpacity.value = withTiming(0, { duration: 110 });
      successOpacity.value = withTiming(0, { duration: 110 });
      spinnerOpacity.value = withTiming(1, { duration: 180 });

      spinDeg.value = 0;
      spinDeg.value = withRepeat(
        withTiming(360, { duration: 820, easing: Easing.linear }),
        -1,
        false
      );
    } else if (state === 'success') {
      morphProgress.value = withTiming(0, { duration: 300, easing: MORPH_EASING });
      colorProgress.value = withTiming(1, { duration: 260 });

      idleOpacity.value = withTiming(0, { duration: 100 });
      spinnerOpacity.value = withTiming(0, { duration: 110 });
      successOpacity.value = withTiming(1, { duration: 240 });

      cancelAnimation(spinDeg);
    } else {
      morphProgress.value = withTiming(0, { duration: 260, easing: MORPH_EASING });
      colorProgress.value = withTiming(0, { duration: 220 });

      spinnerOpacity.value = withTiming(0, { duration: 110 });
      successOpacity.value = withTiming(0, { duration: 110 });
      idleOpacity.value = withTiming(1, { duration: 200 });

      cancelAnimation(spinDeg);
    }
  }, [
    state,
    morphProgress,
    colorProgress,
    idleOpacity,
    spinnerOpacity,
    successOpacity,
    spinDeg,
  ]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      containerWidth.value = w;
    }
  };

  const buttonAnimatedStyle = useAnimatedStyle(() => {
    const targetWidth =
      containerWidth.value > 0
        ? interpolate(morphProgress.value, [0, 1], [containerWidth.value, height])
        : undefined;

    const borderRadius = interpolate(morphProgress.value, [0, 1], [12, height / 2]);
    const backgroundColor = interpolateColor(
      colorProgress.value,
      [0, 1],
      [idleColor, successColor]
    );

    return {
      width: targetWidth ?? '100%',
      height,
      borderRadius,
      backgroundColor,
      transform: [{ scale: pressScale.value }],
    };
  });

  const idleContentStyle = useAnimatedStyle(() => ({
    opacity: idleOpacity.value,
    transform: [{ scale: interpolate(idleOpacity.value, [0, 1], [0.92, 1]) }],
  }));

  const spinnerContentStyle = useAnimatedStyle(() => ({
    opacity: spinnerOpacity.value,
    transform: [{ rotate: `${spinDeg.value}deg` }],
  }));

  const successContentStyle = useAnimatedStyle(() => ({
    opacity: successOpacity.value,
    transform: [{ scale: interpolate(successOpacity.value, [0, 1], [0.9, 1]) }],
  }));

  const isInteractive = state === 'idle' && !disabled;

  const handlePressIn = () => {
    if (!isInteractive) return;
    pressScale.set(withTiming(0.96, { duration: 100 }));
  };

  const handlePressOut = () => {
    pressScale.set(withTiming(1, { duration: 110 }));
  };

  return (
    <View style={[styles.wrapper, style]} onLayout={handleLayout}>
      <Pressable
        disabled={!isInteractive}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.pressable}
      >
        <Animated.View
          style={[
            styles.button,
            disabled && state === 'idle' && styles.disabled,
            buttonAnimatedStyle,
          ]}
        >
          <Animated.View style={[styles.layer, idleContentStyle]} pointerEvents="none">
            <Text style={styles.label} numberOfLines={1}>
              {idleText}
            </Text>
          </Animated.View>

          <Animated.View style={[styles.layer, spinnerContentStyle]} pointerEvents="none">
            <View style={styles.spinnerRing} />
          </Animated.View>

          <Animated.View style={[styles.layer, successContentStyle]} pointerEvents="none">
            <Text style={styles.label} numberOfLines={1}>
              {successText}
            </Text>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    alignItems: 'center',
  },
  pressable: {
    width: '100%',
    alignItems: 'center',
  },
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  disabled: {
    opacity: 0.6,
  },
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  label: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  spinnerRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    borderTopColor: '#FFFFFF',
  },
});
