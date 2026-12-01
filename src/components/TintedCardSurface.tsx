import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppTheme, withAlpha } from '@/theme/appTheme';

interface TintedCardSurfaceProps {
  tint: string;
  cornerRadius?: number;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Elevated dark card surface with subtle diagonal tint gradient & 1px border,
 * matching iOS `.tintedCardSurface(tint:cornerRadius:)`.
 */
export function TintedCardSurface({
  tint,
  cornerRadius = AppTheme.radii.lg,
  style,
  children,
}: TintedCardSurfaceProps) {
  return (
    <View
      style={[
        styles.container,
        {
          borderRadius: cornerRadius,
          borderColor: withAlpha(tint, 0.18),
        },
        style,
      ]}
    >
      <LinearGradient
        colors={[withAlpha(tint, 0.1), 'transparent']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[StyleSheet.absoluteFill, { borderRadius: cornerRadius }]}
        pointerEvents="none"
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: AppTheme.colors.surface,
    borderWidth: 1,
    overflow: 'hidden',
  },
});
