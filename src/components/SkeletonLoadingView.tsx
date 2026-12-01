import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { AppTheme } from '@/theme/appTheme';

interface SkeletonLoadingViewProps {
  showBannerCard?: boolean;
  rowCount?: number;
}

/**
 * Pulsing skeleton placeholder matching iOS SkeletonLoadingView.
 */
export function SkeletonLoadingView({
  showBannerCard = true,
  rowCount = 5,
}: SkeletonLoadingViewProps) {
  const [pulseAnim] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.9,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.45,
          duration: 850,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  return (
    <Animated.View style={[styles.container, { opacity: pulseAnim }]}>
      {showBannerCard ? (
        <View style={styles.bannerCard}>
          <View style={[styles.block, { width: 210, height: 18 }]} />
          <View style={styles.bannerMetrics}>
            <View style={[styles.block, { width: 96, height: 28 }]} />
            <View style={[styles.block, { width: 96, height: 28 }]} />
          </View>
        </View>
      ) : null}

      <View style={styles.listCard}>
        {Array.from({ length: rowCount }).map((_, index) => (
          <View
            key={index}
            style={[
              styles.row,
              index < rowCount - 1 && styles.rowBorder,
            ]}
          >
            <View style={styles.avatar} />
            <View style={styles.rowTextCol}>
              <View style={[styles.block, { width: 132, height: 14 }]} />
              <View style={[styles.blockSubtle, { width: 84, height: 10 }]} />
            </View>
            <View style={[styles.block, { width: 64, height: 16 }]} />
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 16,
  },
  bannerCard: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  bannerMetrics: {
    flexDirection: 'row',
    gap: 18,
  },
  listCard: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: AppTheme.colors.surfaceSubtle,
  },
  rowTextCol: {
    flex: 1,
    gap: 6,
  },
  block: {
    borderRadius: 6,
    backgroundColor: AppTheme.colors.surfaceSubtle,
  },
  blockSubtle: {
    borderRadius: 4,
    backgroundColor: 'rgba(142, 142, 147, 0.09)',
  },
});
