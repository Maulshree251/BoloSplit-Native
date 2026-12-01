import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, withAlpha, type IoniconName } from '@/theme/appTheme';
import { BoloPressable } from './BoloPressable';

interface EmptyStateViewProps {
  icon: IoniconName;
  title: string;
  subtitle: string;
  actionTitle?: string;
  onAction?: () => void;
}

/**
 * Reusable empty state with gentle floating icon badge and optional CTA pill,
 * matching iOS EmptyStateView.
 */
export function EmptyStateView({
  icon,
  title,
  subtitle,
  actionTitle,
  onAction,
}: EmptyStateViewProps) {
  const [floatAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [floatAnim]);

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [3, -3],
  });

  const circleScale = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.96, 1.06],
  });

  return (
    <View style={styles.container}>
      <View style={styles.badgeContainer}>
        <Animated.View
          style={[styles.circleBg, { transform: [{ scale: circleScale }] }]}
        />
        <Animated.View style={{ transform: [{ translateY }] }}>
          <Ionicons name={icon} size={36} color={AppTheme.colors.brand} />
        </Animated.View>
      </View>

      <Text style={styles.title}>{title}</Text>
      <Text style={styles.subtitle}>{subtitle}</Text>

      {actionTitle && onAction ? (
        <BoloPressable onPress={onAction} haptic="light" style={styles.ctaWrap}>
          <LinearGradient
            colors={AppTheme.gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.ctaPill}
          >
            <Text style={styles.ctaText}>{actionTitle}</Text>
          </LinearGradient>
        </BoloPressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
    gap: 12,
  },
  badgeContainer: {
    width: 84,
    height: 84,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  circleBg: {
    position: 'absolute',
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.12),
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: AppTheme.colors.textSecondary,
    textAlign: 'center',
  },
  ctaWrap: {
    marginTop: 4,
    shadowColor: AppTheme.colors.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 6,
  },
  ctaPill: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 999,
  },
  ctaText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
