import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, withAlpha } from '@/theme/appTheme';
import { BoloPressable } from './BoloPressable';

interface FloatingBoloButtonProps {
  onPress: () => void;
  bottomOffset?: number;
}

/**
 * Floating Siri-like "Bolo" capsule trigger positioned bottom-right above the tab bar,
 * matching iOS MainTabView.
 */
export function FloatingBoloButton({
  onPress,
  bottomOffset = 74,
}: FloatingBoloButtonProps) {
  const [pulseAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 2200,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  const ringScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.24],
  });
  const ringOpacity = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 0],
  });

  return (
    <View
      pointerEvents="box-none"
      style={[styles.anchor, { bottom: bottomOffset }]}
    >
      <BoloPressable
        onPress={onPress}
        pressScale={0.93}
        haptic="medium"
        accessibilityLabel="Speak expense"
        accessibilityRole="button"
      >
        <View style={styles.stack}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.pulseRing,
              {
                opacity: ringOpacity,
                transform: [{ scale: ringScale }],
              },
            ]}
          />
          <LinearGradient
            colors={AppTheme.gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.capsule}
          >
            <Ionicons name="mic" size={20} color="#FFFFFF" />
            <Text style={styles.label}>Bolo</Text>
          </LinearGradient>
        </View>
      </BoloPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    right: 20,
    zIndex: 40,
  },
  stack: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 999,
    borderWidth: 2.5,
    borderColor: withAlpha(AppTheme.colors.brand, 0.75),
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    shadowColor: AppTheme.colors.brand,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 10,
  },
  label: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
