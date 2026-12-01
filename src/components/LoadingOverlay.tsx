import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AppTheme } from '@/theme/appTheme';

interface LoadingOverlayProps {
  visible: boolean;
  message: string;
}

/**
 * Centered dark modal loading overlay matching iOS `.overlay { ProgressView(...) }`.
 */
export function LoadingOverlay({ visible, message }: LoadingOverlayProps) {
  if (!visible) return null;

  return (
    <View style={styles.backdrop}>
      <View style={styles.pill}>
        <ActivityIndicator color={AppTheme.colors.brand} />
        <Text style={styles.text}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
  },
  pill: {
    backgroundColor: AppTheme.colors.surfaceElevated,
    borderRadius: 14,
    paddingHorizontal: 22,
    paddingVertical: 16,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
  },
  text: {
    fontSize: 14,
    color: AppTheme.colors.textPrimary,
    fontWeight: '500',
  },
});
