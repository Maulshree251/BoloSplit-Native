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
import { useRouter } from 'expo-router';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ModalHeader } from '@/components/ModalHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, withAlpha } from '@/theme/appTheme';

type GroupSheetMode = 'create' | 'join';

/**
 * Modal allowing users to create a new group or join one via 6-char invite code,
 * matching iOS CreateOrJoinGroupSheet.
 */
export default function CreateOrJoinGroupModal() {
  const router = useRouter();
  const { refreshAllFeeds } = useAppData();

  const [mode, setMode] = useState<GroupSheetMode>('create');
  const [groupName, setGroupName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isValid =
    mode === 'create'
      ? groupName.trim().length > 0
      : inviteCode.trim().length > 0;

  const handleSubmit = async () => {
    if (!isValid || isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      if (mode === 'create') {
        await ledgerService.createGroup(groupName.trim());
      } else {
        await ledgerService.joinGroup(inviteCode.trim());
      }
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Group request failed.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title={mode === 'create' ? 'Create Group' : 'Join by Code'}
        confirmLabel={mode === 'create' ? 'Create' : 'Join'}
        confirmDisabled={!isValid || isSubmitting}
        onCancel={() => router.back()}
        onConfirm={() => void handleSubmit()}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <SegmentedControl
            options={[
              { value: 'create', label: 'Create Group' },
              { value: 'join', label: 'Join by Code' },
            ]}
            value={mode}
            onChange={(next) => {
              setMode(next);
              setErrorMessage(null);
            }}
          />

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {mode === 'create' ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>NEW GROUP</Text>
              <View style={styles.card}>
                <TextInput
                  value={groupName}
                  onChangeText={setGroupName}
                  placeholder="Group name (e.g. Goa Trip, Flat 302)"
                  placeholderTextColor={AppTheme.colors.textTertiary}
                  style={styles.input}
                />
              </View>
              <Text style={styles.footerText}>
                A 6-character invite code is generated automatically so friends can join or you can add members directly.
              </Text>
            </View>
          ) : (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>INVITE CODE</Text>
              <View style={styles.card}>
                <TextInput
                  value={inviteCode}
                  onChangeText={setInviteCode}
                  placeholder="6-character code (e.g. A1B2C3)"
                  placeholderTextColor={AppTheme.colors.textTertiary}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={[styles.input, styles.codeInput]}
                />
              </View>
              <Text style={styles.footerText}>
                Ask any group member for the invite code shown in their Group Details screen.
              </Text>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay
        visible={isSubmitting}
        message={mode === 'create' ? 'Creating group...' : 'Joining group...'}
      />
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
  codeInput: {
    fontFamily: 'monospace',
    letterSpacing: 1.5,
  },
  footerText: {
    fontSize: 12,
    lineHeight: 17,
    color: AppTheme.colors.textTertiary,
    paddingHorizontal: 4,
  },
});
