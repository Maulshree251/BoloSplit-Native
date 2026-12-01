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
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, withAlpha } from '@/theme/appTheme';
import { parseAliases } from '@/utils/friends';

/**
 * Modal form to register a friend by email or phone with optional nickname & voice aliases,
 * matching iOS AddFriendSheet.
 */
export default function AddFriendModal() {
  const router = useRouter();
  const { refreshAllFeeds } = useAppData();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [nickname, setNickname] = useState('');
  const [aliasesText, setAliasesText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const hasContactIdentifier =
    email.trim().length > 0 || phone.trim().length > 0;

  const handleSave = async () => {
    if (!hasContactIdentifier || isSaving) return;

    setErrorMessage(null);
    setIsSaving(true);
    try {
      await ledgerService.createFriend({
        friend_email: email.trim() || null,
        friend_phone: phone.trim() || null,
        friend_name: name.trim() || null,
        nickname: nickname.trim() || null,
        aliases: parseAliases(aliasesText),
      });
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to add friend.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title="Add Friend"
        confirmDisabled={!hasContactIdentifier || isSaving}
        onCancel={() => router.back()}
        onConfirm={() => void handleSave()}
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
            <Text style={styles.sectionTitle}>FRIEND DETAILS</Text>
            <View style={styles.card}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Name (e.g. Sahaj)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                style={[styles.input, styles.inputDivider]}
              />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email (e.g. sahaj@gmail.com)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                style={[styles.input, styles.inputDivider]}
              />
              <TextInput
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone (e.g. +919876543210)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                keyboardType="phone-pad"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              NICKNAME & VOICE ALIASES (OPTIONAL)
            </Text>
            <View style={styles.card}>
              <TextInput
                value={nickname}
                onChangeText={setNickname}
                placeholder="Nickname (optional, e.g. Bro)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                style={[styles.input, styles.inputDivider]}
              />
              <TextInput
                value={aliasesText}
                onChangeText={setAliasesText}
                placeholder="Spoken aliases (comma separated)"
                placeholderTextColor={AppTheme.colors.textTertiary}
                autoCapitalize="none"
                autoCorrect={false}
                style={styles.input}
              />
            </View>
            <Text style={styles.footerText}>
              Set a unique nickname (e.g. &quot;Rishabh Office&quot;) and spoken aliases (e.g. &quot;office bro, rishabh office&quot;) so BoloSplit Voice and balances tell friends apart without conflicts.
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.infoText}>
              At least an email or phone number is required. Even if your friend hasn&apos;t joined BoloSplit yet, you can start splitting with them immediately.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isSaving} message="Adding friend..." />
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
    gap: 20,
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
  infoText: {
    padding: 14,
    fontSize: 13,
    lineHeight: 18,
    color: AppTheme.colors.textSecondary,
  },
});
