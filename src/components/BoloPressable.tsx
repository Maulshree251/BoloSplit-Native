import React, { useState } from 'react';
import {
  Animated,
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';

export type BoloHaptic = 'light' | 'medium' | 'heavy' | null;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface BoloPressableProps extends Omit<PressableProps, 'style'> {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  pressScale?: number;
  haptic?: BoloHaptic;
}

function triggerHaptic(haptic: BoloHaptic) {
  if (!haptic) return;
  const map: Record<Exclude<BoloHaptic, null>, Haptics.ImpactFeedbackStyle> = {
    light: Haptics.ImpactFeedbackStyle.Light,
    medium: Haptics.ImpactFeedbackStyle.Medium,
    heavy: Haptics.ImpactFeedbackStyle.Heavy,
  };
  void Haptics.impactAsync(map[haptic]);
}

/**
 * Tactile spring-scaled pressable matching iOS BoloPressButtonStyle.
 * Applies `style` directly to the animated pressable so flex/sizing props work in rows.
 */
export function BoloPressable({
  children,
  style,
  pressScale = 0.96,
  haptic = null,
  onPressIn,
  onPressOut,
  disabled,
  ...rest
}: BoloPressableProps) {
  const [scaleAnim] = useState(() => new Animated.Value(1));
  const [opacityAnim] = useState(() => new Animated.Value(1));

  const handlePressIn: PressableProps['onPressIn'] = (event) => {
    if (!disabled) {
      triggerHaptic(haptic);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: pressScale,
          speed: 32,
          bounciness: 4,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 0.9,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();
    }
    onPressIn?.(event);
  };

  const handlePressOut: PressableProps['onPressOut'] = (event) => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        speed: 26,
        bounciness: 6,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 140,
        useNativeDriver: true,
      }),
    ]).start();
    onPressOut?.(event);
  };

  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[
        style,
        {
          opacity: disabled ? 0.5 : opacityAnim,
          transform: [{ scale: scaleAnim }],
        },
      ]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  );
}
