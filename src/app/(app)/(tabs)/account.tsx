import React, { useMemo } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { BoloPressable } from '@/components/BoloPressable';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { AppTheme, withAlpha } from '@/theme/appTheme';

export default function AccountTabScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { friends, clearAllFeeds } = useAppData();

  const customizedAliasCount = useMemo(
    () =>
      friends.filter((friend) => {
        const hasNick = Boolean(friend.nickname?.trim());
        return hasNick || (friend.aliases?.length ?? 0) > 0;
      }).length,
    [friends]
  );

  const handleSignOutPress = () => {
    Alert.alert('Sign out of BoloSplit?', 'You can sign back in anytime.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: () => {
          clearAllFeeds();
          void signOut();
        },
      },
    ]);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {user ? (
        <View style={styles.card}>
          <View style={styles.profileRow}>
            <UserAvatarBadge
              name={user.displayName}
              size={58}
              ringColor={AppTheme.colors.brand}
            />
            <View style={styles.profileText}>
              <Text style={styles.userName}>{user.displayName}</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
            </View>
          </View>
        </View>
      ) : null}

      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeader}>VOICE & FRIENDS</Text>
        <BoloPressable
          onPress={() => router.push('/friend-aliases')}
          haptic="light"
          pressScale={0.98}
        >
          <View style={styles.card}>
            <View style={styles.aliasRow}>
              <View style={styles.aliasIconBox}>
                <Ionicons name="id-card" size={18} color={AppTheme.colors.brand} />
              </View>
              <View style={styles.aliasTextCol}>
                <Text style={styles.rowTitle}>Friend Nicknames & Aliases</Text>
                <Text style={styles.rowSubtitle}>
                  {customizedAliasCount > 0
                    ? `${customizedAliasCount} customized • Manage voice & balance names`
                    : 'Custom names for voice & balances without conflicts'}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={AppTheme.colors.textTertiary}
              />
            </View>
          </View>
        </BoloPressable>
        <Text style={styles.sectionFooter}>
          Give friends unique nicknames and spoken aliases (like &quot;Rishabh Office&quot; or &quot;flatmate&quot;) so BoloSplit resolves balances and voice commands without name collisions.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.currencyRow}>
          <Text style={styles.rowTitle}>Currency</Text>
          <Text style={styles.currencyValue}>INR (₹)</Text>
        </View>
      </View>

      <BoloPressable onPress={handleSignOutPress} haptic="medium">
        <View style={styles.card}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </View>
      </BoloPressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 96,
    gap: 18,
  },
  card: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    padding: 16,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileText: {
    flex: 1,
    gap: 4,
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  userEmail: {
    fontSize: 14,
    color: AppTheme.colors.textSecondary,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
    paddingHorizontal: 6,
    letterSpacing: 0.4,
  },
  sectionFooter: {
    fontSize: 12,
    lineHeight: 17,
    color: AppTheme.colors.textTertiary,
    paddingHorizontal: 6,
  },
  aliasRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  aliasIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  aliasTextCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: AppTheme.colors.textPrimary,
  },
  rowSubtitle: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  currencyValue: {
    fontSize: 15,
    color: AppTheme.colors.textSecondary,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
    color: AppTheme.colors.danger,
  },
});
