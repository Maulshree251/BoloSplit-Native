import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BoloPressable } from '@/components/BoloPressable';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { ModalHeader } from '@/components/ModalHeader';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, withAlpha } from '@/theme/appTheme';
import { resolveDisplayName } from '@/types/models';
import {
  findConflictingFriend,
  normalizeAliases,
  parseAliases,
} from '@/utils/friends';

/**
 * Modal for editing a friend's custom nickname and spoken voice aliases,
 * with live client-side conflict checking matching iOS EditFriendAliasSheet.
 */
export default function EditFriendAliasModal() {
  const router = useRouter();
  const { friendId } = useLocalSearchParams<{ friendId: string }>();
  const { friends, refreshAllFeeds } = useAppData();

  const friend = useMemo(
    () => friends.find((f) => f.friend_id === friendId) ?? null,
    [friends, friendId]
  );

  const [nickname, setNickname] = useState(friend?.nickname ?? '');
  const [aliases, setAliases] = useState<string[]>(friend?.aliases ?? []);
  const [newAliasText, setNewAliasText] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pendingAliases = useMemo(() => {
    const extra = parseAliases(newAliasText);
    return normalizeAliases([...aliases, ...extra]);
  }, [aliases, newAliasText]);

  const conflict = useMemo(
    () =>
      findConflictingFriend(
        friends,
        nickname,
        pendingAliases,
        friendId
      ),
    [friends, nickname, pendingAliases, friendId]
  );

  const hasAnyCustomization =
    nickname.trim().length > 0 || pendingAliases.length > 0;

  const commitPendingAliases = () => {
    const parsed = parseAliases(newAliasText);
    if (parsed.length === 0) return;
    setAliases((prev) => normalizeAliases([...prev, ...parsed]));
    setNewAliasText('');
  };

  const removeAlias = (target: string) => {
    setAliases((prev) => prev.filter((item) => item !== target));
  };

  const submit = async (clearAll: boolean) => {
    if (!friendId || isSaving) return;

    setErrorMessage(null);
    setIsSaving(true);
    try {
      await ledgerService.updateFriendAliases(friendId, {
        nickname: clearAll ? null : nickname.trim() || null,
        aliases: clearAll ? [] : pendingAliases,
      });
      await refreshAllFeeds();
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to update aliases.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const confirmClearAll = () => {
    Alert.alert(
      'Clear Nickname & Aliases?',
      'This will reset your custom nickname and spoken aliases for this friend.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: () => {
            setNickname('');
            setAliases([]);
            setNewAliasText('');
            void submit(true);
          },
        },
      ]
    );
  };

  const conflictDisplayName = conflict
    ? resolveDisplayName(conflict.friend.friend_name, conflict.friend.nickname)
    : '';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <ModalHeader
        title="Edit Friend Alias"
        confirmDisabled={!friend || conflict !== null || isSaving}
        onCancel={() => router.back()}
        onConfirm={() => void submit(false)}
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

          {conflict ? (
            <View style={styles.conflictBox}>
              <Ionicons
                name="warning"
                size={18}
                color={AppTheme.colors.owedNegative}
              />
              <Text style={styles.conflictText}>
                &quot;{conflict.label}&quot; is already assigned to {conflictDisplayName}. Choose a unique name to avoid voice &amp; balance conflicts.
              </Text>
            </View>
          ) : null}

          {friend ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>FRIEND ACCOUNT</Text>
              <View style={styles.accountCard}>
                <UserAvatarBadge name={friend.friend_name} size={42} />
                <View style={styles.accountTextCol}>
                  <Text style={styles.accountName}>{friend.friend_name}</Text>
                  {friend.friend_phone ? (
                    <Text style={styles.accountSub}>{friend.friend_phone}</Text>
                  ) : null}
                  <Text style={styles.accountSub}>{friend.friend_email}</Text>
                </View>
              </View>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>CUSTOM NICKNAME</Text>
            <View style={styles.card}>
              <View style={styles.inputRow}>
                <TextInput
                  value={nickname}
                  onChangeText={setNickname}
                  placeholder="e.g. Rishabh Office, Flatmate"
                  placeholderTextColor={AppTheme.colors.textTertiary}
                  style={styles.inputFlex}
                />
                {nickname.length > 0 ? (
                  <Pressable onPress={() => setNickname('')} hitSlop={8}>
                    <Ionicons
                      name="close-circle"
                      size={18}
                      color={AppTheme.colors.textSecondary}
                    />
                  </Pressable>
                ) : null}
              </View>
            </View>
            <Text style={styles.footerText}>
              Shown on your Friends list, Balances, and Group rosters. Leave blank to display their account name.
            </Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              SPOKEN ALIASES ({aliases.length})
            </Text>
            <View style={styles.card}>
              <View style={styles.inputRow}>
                <TextInput
                  value={newAliasText}
                  onChangeText={setNewAliasText}
                  placeholder="Add alias (e.g. office bro, flatmate)"
                  placeholderTextColor={AppTheme.colors.textTertiary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="done"
                  onSubmitEditing={commitPendingAliases}
                  style={styles.inputFlex}
                />
                <Pressable
                  onPress={commitPendingAliases}
                  disabled={parseAliases(newAliasText).length === 0}
                  hitSlop={8}
                >
                  <Text
                    style={[
                      styles.addBtnText,
                      parseAliases(newAliasText).length === 0 &&
                        styles.disabledOpacity,
                    ]}
                  >
                    Add
                  </Text>
                </Pressable>
              </View>

              {aliases.length > 0 ? (
                <View style={styles.chipsWrap}>
                  {aliases.map((alias) => (
                    <View key={alias} style={styles.aliasChip}>
                      <Text style={styles.aliasChipText}>{alias}</Text>
                      <Pressable
                        onPress={() => removeAlias(alias)}
                        hitSlop={6}
                        accessibilityLabel={`Remove alias ${alias}`}
                      >
                        <Ionicons
                          name="close-circle"
                          size={15}
                          color={AppTheme.colors.textSecondary}
                        />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
            <Text style={styles.footerText}>
              Add comma-separated or individual aliases so BoloSplit Voice matches this friend accurately (e.g. &quot;Add 200 on office bro&quot;).
            </Text>
          </View>

          {hasAnyCustomization ? (
            <BoloPressable
              onPress={confirmClearAll}
              disabled={isSaving}
              haptic="medium"
            >
              <View style={styles.clearCard}>
                <Text style={styles.clearText}>Clear Nickname &amp; Aliases</Text>
              </View>
            </BoloPressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <LoadingOverlay visible={isSaving} message="Saving..." />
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
  conflictBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: withAlpha(AppTheme.colors.owedNegative, 0.14),
    borderWidth: 1,
    borderColor: withAlpha(AppTheme.colors.owedNegative, 0.3),
    borderRadius: 12,
    padding: 12,
  },
  conflictText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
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
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    padding: 14,
  },
  accountTextCol: {
    flex: 1,
    gap: 2,
  },
  accountName: {
    fontSize: 16,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  accountSub: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  card: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    overflow: 'hidden',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  inputFlex: {
    flex: 1,
    fontSize: 15,
    color: AppTheme.colors.textPrimary,
    padding: 0,
  },
  addBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: AppTheme.colors.brand,
  },
  disabledOpacity: {
    opacity: 0.4,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: AppTheme.colors.border,
  },
  aliasChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
  },
  aliasChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  footerText: {
    fontSize: 12,
    lineHeight: 17,
    color: AppTheme.colors.textTertiary,
    paddingHorizontal: 4,
  },
  clearCard: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: withAlpha(AppTheme.colors.danger, 0.25),
    paddingVertical: 14,
    alignItems: 'center',
  },
  clearText: {
    fontSize: 15,
    fontWeight: '600',
    color: AppTheme.colors.danger,
  },
});
