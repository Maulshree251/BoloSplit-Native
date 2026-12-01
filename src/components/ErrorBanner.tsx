import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppTheme, withAlpha } from '@/theme/appTheme';
import { BoloPressable } from './BoloPressable';

interface ErrorBannerProps {
  message: string;
  onRetry: () => void;
}

/**
 * Dismissible/retryable inline error banner matching iOS ErrorBanner.
 */
export function ErrorBanner({ message, onRetry }: ErrorBannerProps) {
  return (
    <View style={styles.container}>
      <Ionicons name="warning" size={18} color={AppTheme.colors.warning} />
      <Text style={styles.message} numberOfLines={3}>
        {message}
      </Text>
      <BoloPressable onPress={onRetry} haptic="light" style={styles.retryBtn}>
        <Text style={styles.retryText}>Retry</Text>
      </BoloPressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: withAlpha(AppTheme.colors.warning, 0.14),
    borderWidth: 1,
    borderColor: withAlpha(AppTheme.colors.warning, 0.28),
  },
  message: {
    flex: 1,
    fontSize: 13,
    color: AppTheme.colors.textPrimary,
  },
  retryBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: withAlpha(AppTheme.colors.warning, 0.18),
  },
  retryText: {
    fontSize: 13,
    fontWeight: '600',
    color: AppTheme.colors.warning,
  },
});
