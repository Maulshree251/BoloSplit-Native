import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AppTheme } from '@/theme/appTheme';

interface ModalHeaderProps {
  title: string;
  cancelLabel?: string;
  confirmLabel?: string;
  confirmDisabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * Reusable iOS-style modal header bar (Cancel | Title | Confirm).
 */
export function ModalHeader({
  title,
  cancelLabel = 'Cancel',
  confirmLabel = 'Save',
  confirmDisabled = false,
  onCancel,
  onConfirm,
}: ModalHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable onPress={onCancel} hitSlop={8} style={styles.sideBtn}>
        <Text style={styles.cancelText}>{cancelLabel}</Text>
      </Pressable>

      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      <Pressable
        onPress={onConfirm}
        disabled={confirmDisabled}
        hitSlop={8}
        style={[styles.sideBtn, styles.rightAlign]}
      >
        <Text
          style={[
            styles.confirmText,
            confirmDisabled && styles.confirmDisabled,
          ]}
        >
          {confirmLabel}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
    backgroundColor: AppTheme.colors.surface,
  },
  sideBtn: {
    minWidth: 64,
  },
  rightAlign: {
    alignItems: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  cancelText: {
    fontSize: 16,
    color: AppTheme.colors.textSecondary,
  },
  confirmText: {
    fontSize: 16,
    fontWeight: '700',
    color: AppTheme.colors.brand,
  },
  confirmDisabled: {
    opacity: 0.4,
  },
});
