import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ModalHeader } from '@/components/ModalHeader';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, withAlpha } from '@/theme/appTheme';

/**
 * Modal form to add a member directly to a group by email or phone,
 * matching iOS AddGroupMemberSheet.
 */
export default function AddGroupMemberModal() {
  const router = useRouter();
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const { refreshAllFeeds } = useAppData();

  const [identifier, setIdentifier] = useState('');
  const [name, setName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isValid = Boolean(groupId) && identifier.trim().length > 0;

  const handleAdd = async () => {
    if (!isValid || isAdding) return;

    setErrorMessage(null);
    setIsAdding(true);
    try {
      await ledgerService.addGroupMember(
        groupId,
        identifier.trim(),
        name.trim() || null,
        'member'
      );
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to add member.'
      );
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title="Add Group Member"
        confirmLabel="Add"
        confirmDisabled={!isValid || isAdding}
        onCancel={() => router.back()}
        onConfirm={() => void handleAdd()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>MEMBER INFO</Text>
            <View style={styles.card}>
              <TextInput
                value={identifier}
                onChangeText={setIdentifier}
                placeholder="Email or Phone (e.g. sahaj@gmail.com)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, styles.inputDivider]}
              />
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Name (optional if new user)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                style={styles.input}
              />
            </View>
            <Text style={styles.footerText}>
              Adding a member to this group also links them as a friend so voice expenses work seamlessly.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isAdding} message="Adding member..." />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 18,
  },
  errorBox: {
    backgroundColor: withAlpha(AppTheme.colors.owedNegative, 0.14),
    borderWidth: 1,
    borderColor: withAlpha(AppTheme.colors.owedNegative, 0.3),
    borderRadius: 12,
    padding: 12,
  },
  errorText: {
    fontSize: 13,
    color: AppTheme.colors.owedNegative,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
    paddingHorizontal: 4,
    letterSpacing: 0.4,
  },
  card: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    overflow: 'hidden',
  },
  input: {
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    color: AppTheme.colors.textPrimary,
  },
  inputDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
  },
  footerText: {
    fontSize: 12,
    lineHeight: 17,
    color: AppTheme.colors.textTertiary,
    paddingHorizontal: 4,
  },
});
