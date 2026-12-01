import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useRouter } from 'expo-router';
import { EmptyStateView } from '@/components/EmptyStateView';
import { ErrorBanner } from '@/components/ErrorBanner';
import { SearchBar } from '@/components/SearchBar';
import { SkeletonLoadingView } from '@/components/SkeletonLoadingView';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import { useAppData } from '@/context/AppDataContext';
import { AppTheme, withAlpha } from '@/theme/appTheme';
import { resolveDisplayName, type FriendRead } from '@/types/models';

/**
 * Manage per-user custom nicknames and spoken voice aliases for all friends,
 * matching iOS FriendAliasesView.
 */
export default function FriendAliasesScreen() {
  const router = useRouter();
  const { friends, isRefreshingAll, feedError, refreshAllFeeds } = useAppData();
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    if (friends.length === 0 && !isRefreshingAll) {
      void refreshAllFeeds();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sortedFriends = useMemo(
    () =>
      [...friends].sort((a, b) =>
        resolveDisplayName(a.friend_name, a.nickname).localeCompare(
          resolveDisplayName(b.friend_name, b.nickname),
          undefined,
          { sensitivity: 'base' }
        )
      ),
    [friends]
  );

  const filteredFriends = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return sortedFriends;
    return sortedFriends.filter(
      (f) =>
        f.friend_name.toLowerCase().includes(q) ||
        (f.nickname?.toLowerCase().includes(q) ?? false) ||
        f.friend_email.toLowerCase().includes(q) ||
        (f.friend_phone?.toLowerCase().includes(q) ?? false) ||
        f.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [sortedFriends, searchText]);

  const headerRight = () => (
    <Pressable
      onPress={() => router.push('/add-friend')}
      hitSlop={10}
      accessibilityLabel="Add friend"
    >
      <Ionicons name="person-add" size={20} color={AppTheme.colors.brand} />
    </Pressable>
  );

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={isRefreshingAll}
          onRefresh={() => void refreshAllFeeds()}
          tintColor={AppTheme.colors.brand}
        />
      }
    >
      <Stack.Screen
        options={{
          title: 'Nicknames & Aliases',
          headerRight,
        }}
      />

      <SearchBar
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Search name, phone, email, or alias"
      />

      {feedError ? (
        <ErrorBanner message={feedError} onRetry={() => void refreshAllFeeds()} />
      ) : null}

      <View style={styles.infoCard}>
        <View style={styles.infoIconBox}>
          <Ionicons name="radio" size={18} color={AppTheme.colors.brand} />
        </View>
        <View style={styles.infoTextCol}>
          <Text style={styles.infoTitle}>Conflict-Free Custom Names</Text>
          <Text style={styles.infoSubtitle}>
            Each nickname and spoken alias is unique to you. Use them in &quot;Bolo&quot; voice commands (e.g. &quot;Add 200 on Rishabh Office&quot;) and across your balances.
          </Text>
        </View>
      </View>

      {isRefreshingAll && friends.length === 0 ? (
        <SkeletonLoadingView showBannerCard={false} rowCount={5} />
      ) : friends.length === 0 ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="people"
            title="No friends yet"
            subtitle="Add a friend or join a group, then assign custom nicknames and spoken aliases here."
            actionTitle="Add Friend"
            onAction={() => router.push('/add-friend')}
          />
        </View>
      ) : filteredFriends.length === 0 ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="search"
            title="No matching friends"
            subtitle="Try searching by name, nickname, phone, email, or alias."
          />
        </View>
      ) : (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>
            Friends ({filteredFriends.length})
          </Text>
          <View style={styles.card}>
            {filteredFriends.map((friend, index) => (
              <FriendAliasRow
                key={friend.id}
                friend={friend}
                isLast={index === filteredFriends.length - 1}
                onPress={() =>
                  router.push({
                    pathname: '/edit-friend-alias',
                    params: { friendId: friend.friend_id },
                  })
                }
              />
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

function FriendAliasRow({
  friend,
  isLast,
  onPress,
}: {
  friend: FriendRead;
  isLast: boolean;
  onPress: () => void;
}) {
  const displayName = resolveDisplayName(friend.friend_name, friend.nickname);
  const hasNickname = Boolean(friend.nickname?.trim());
  const contactLabel = friend.friend_phone || friend.friend_email;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <UserAvatarBadge
        name={displayName}
        size={42}
        ringColor={hasNickname ? AppTheme.colors.brand : null}
      />

      <View style={styles.rowTextCol}>
        <View style={styles.nameRow}>
          <Text style={styles.displayName} numberOfLines={1}>
            {displayName}
          </Text>
          {hasNickname ? (
            <View style={styles.nickPill}>
              <Text style={styles.nickPillText}>Nickname</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.contactText} numberOfLines={1}>
          {hasNickname &&
          displayName.toLowerCase() !== friend.friend_name.toLowerCase()
            ? `${friend.friend_name} • ${contactLabel}`
            : contactLabel}
        </Text>

        {friend.aliases.length > 0 ? (
          <View style={styles.aliasChipsRow}>
            {friend.aliases.map((alias) => (
              <View key={alias} style={styles.aliasPill}>
                <Text style={styles.aliasPillText}>{alias}</Text>
              </View>
            ))}
          </View>
        ) : !hasNickname ? (
          <Text style={styles.tapHint}>
            Tap to set nickname or spoken aliases
          </Text>
        ) : null}
      </View>

      <Ionicons
        name="chevron-forward"
        size={15}
        color={AppTheme.colors.textTertiary}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    padding: 14,
  },
  infoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextCol: {
    flex: 1,
    gap: 3,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  infoSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: AppTheme.colors.textSecondary,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
    paddingHorizontal: 4,
  },
  card: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  rowTextCol: {
    flex: 1,
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  displayName: {
    fontSize: 16,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  nickPill: {
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  nickPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: AppTheme.colors.brand,
  },
  contactText: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  aliasChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  aliasPill: {
    backgroundColor: AppTheme.colors.surfaceSubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  aliasPillText: {
    fontSize: 11,
    fontWeight: '500',
    color: AppTheme.colors.textPrimary,
  },
  tapHint: {
    fontSize: 11,
    color: AppTheme.colors.textTertiary,
  },
});
