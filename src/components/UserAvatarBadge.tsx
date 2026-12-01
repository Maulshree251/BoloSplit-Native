import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { getAvatarColor, withAlpha } from '@/theme/appTheme';

interface UserAvatarBadgeProps {
  name: string;
  size?: number;
  ringColor?: string | null;
}

/**
 * Circular initial badge with deterministic palette color and optional balance ring,
 * matching iOS UserAvatarBadge.
 */
export function UserAvatarBadge({
  name,
  size = 42,
  ringColor = null,
}: UserAvatarBadgeProps) {
  const baseColor = getAvatarColor(name);
  const initial = (name.trim().charAt(0) || '?').toUpperCase();

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: ringColor ? withAlpha(ringColor, 0.55) : 'transparent',
          borderWidth: ringColor ? 2 : 0,
        },
      ]}
    >
      <LinearGradient
        colors={[withAlpha(baseColor, 0.24), withAlpha(baseColor, 0.1)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]}
      />
      <Text
        style={[
          styles.initial,
          {
            fontSize: Math.round(size * 0.42),
            color: baseColor,
          },
        ]}
      >
        {initial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initial: {
    fontWeight: '700',
  },
});
