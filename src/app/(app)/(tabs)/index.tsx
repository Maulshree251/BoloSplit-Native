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
import { Tabs, useRouter } from 'expo-router';
import { BalanceBannerCard } from '@/components/BalanceBannerCard';
import { EmptyStateView } from '@/components/EmptyStateView';
import { ErrorBanner } from '@/components/ErrorBanner';
import { FilterChipStrip, type FilterChipOption } from '@/components/FilterChipStrip';
import { SearchBar } from '@/components/SearchBar';
import { SkeletonLoadingView } from '@/components/SkeletonLoadingView';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import { useAppData } from '@/context/AppDataContext';
import { AppTheme, getBalanceColor, withAlpha } from '@/theme/appTheme';
import { formatINR } from '@/utils/currency';
import {
  filterFriendRows,
  mergeFriendRows,
  type FriendBalanceFilter,
  type FriendRowItem,
} from '@/utils/friends';

const FRIEND_FILTER_OPTIONS: FilterChipOption[] = [
  { id: 'all', label: 'All' },
  { id: 'owedToYou', label: 'Owed to you' },
  { id: 'youOwe', label: 'You owe' },
  { id: 'settled', label: 'Settled' },
];

export default function FriendsTabScreen() {
  const router = useRouter();
  const {
    balanceSummary,
    friends,
    isRefreshingAll,
    feedError,
    refreshAllFeeds,
  } = useAppData();

  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState<FriendBalanceFilter>('all');

  useEffect(() => {
    if (balanceSummary === null) {
      void refreshAllFeeds();
    }
  }, [balanceSummary, refreshAllFeeds]);

  const friendRows = useMemo(
    () => mergeFriendRows(balanceSummary, friends),
    [balanceSummary, friends]
  );

  const filteredFriends = useMemo(
    () => filterFriendRows(friendRows, filter, searchText),
    [friendRows, filter, searchText]
  );

  if (isRefreshingAll && balanceSummary === null) {
    return (
      <ScrollView style={styles.screen}>
        <Tabs.Screen
          options={{
            headerRight: () => (
              <Pressable
                onPress={() => router.push('/add-friend')}
                hitSlop={10}
                style={styles.headerAddBtn}
                accessibilityLabel="Add friend"
              >
                <Ionicons name="person-add" size={20} color={AppTheme.colors.brand} />
              </Pressable>
            ),
          }}
        />
        <SkeletonLoadingView showBannerCard rowCount={5} />
      </ScrollView>
    );
  }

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
      <Tabs.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/add-friend')}
              hitSlop={10}
              style={styles.headerAddBtn}
              accessibilityLabel="Add friend"
            >
              <Ionicons name="person-add" size={20} color={AppTheme.colors.brand} />
            </Pressable>
          ),
        }}
      />

      <SearchBar
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Search friends or aliases"
      />

      {feedError ? (
        <ErrorBanner message={feedError} onRetry={() => void refreshAllFeeds()} />
      ) : null}

      {balanceSummary ? <BalanceBannerCard summary={balanceSummary} /> : null}

      {friendRows.length > 0 ? (
        <FilterChipStrip
          options={FRIEND_FILTER_OPTIONS}
          selectedId={filter}
          onSelect={(id) => setFilter(id as FriendBalanceFilter)}
        />
      ) : null}

      {friendRows.length === 0 && !isRefreshingAll ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="people"
            title="No friends yet"
            subtitle="Add a friend, then speak to Bolo to split your first expense."
            actionTitle="Add Friend"
            onAction={() => router.push('/add-friend')}
          />
        </View>
      ) : filteredFriends.length === 0 ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="search"
            title="No matching friends"
            subtitle="Try adjusting your search or balance filter."
          />
        </View>
      ) : (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>
            Friends ({filteredFriends.length})
          </Text>
          <View style={styles.card}>
            {filteredFriends.map((friend, index) => (
              <FriendBalanceRow
                key={friend.id}
                friend={friend}
                isLast={index === filteredFriends.length - 1}
                onPress={() =>
                  router.push({
                    pathname: '/friend/[id]',
                    params: {
                      id: friend.id,
                      name: friend.name,
                      nickname: friend.nickname ?? '',
                      netBalance: String(friend.netBalance),
                      aliases: friend.aliases.join(','),
                    },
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

function FriendBalanceRow({
  friend,
  isLast,
  onPress,
}: {
  friend: FriendRowItem;
  isLast: boolean;
  onPress: () => void;
}) {
  const hasDistinctNick =
    Boolean(friend.nickname?.trim()) &&
    friend.nickname!.trim().toLowerCase() !== friend.name.trim().toLowerCase();

  const subtitle = hasDistinctNick
    ? friend.aliases.length > 0
      ? `${friend.name} • ${friend.aliases.slice(0, 2).join(', ')}`
      : friend.name
    : friend.aliases.length > 0
      ? `Aliases: ${friend.aliases.slice(0, 2).join(', ')}`
      : null;

  const balanceTint = getBalanceColor(friend.netBalance);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.friendRow,
        !isLast && styles.rowBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <UserAvatarBadge
        name={friend.displayName}
        size={44}
        ringColor={friend.netBalance === 0 ? null : balanceTint}
      />

      <View style={styles.friendTextCol}>
        <Text style={styles.friendName} numberOfLines={1}>
          {friend.displayName}
        </Text>
        {subtitle ? (
          <Text style={styles.friendSubtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.rowRight}>
        {friend.netBalance > 0 ? (
          <View style={styles.amountAlign}>
            <Text style={[styles.balanceLabel, { color: AppTheme.colors.owedPositive }]}>
              owes you
            </Text>
            <Text style={[styles.balanceAmount, { color: AppTheme.colors.owedPositive }]}>
              {formatINR(friend.netBalance)}
            </Text>
          </View>
        ) : friend.netBalance < 0 ? (
          <View style={styles.amountAlign}>
            <Text style={[styles.balanceLabel, { color: AppTheme.colors.owedNegative }]}>
              you owe
            </Text>
            <Text style={[styles.balanceAmount, { color: AppTheme.colors.owedNegative }]}>
              {formatINR(Math.abs(friend.netBalance))}
            </Text>
          </View>
        ) : (
          <View style={styles.settledPill}>
            <Text style={styles.settledText}>settled up</Text>
          </View>
        )}

        <Ionicons
          name="chevron-forward"
          size={15}
          color={AppTheme.colors.textTertiary}
        />
      </View>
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
    paddingBottom: 96,
    gap: 14,
  },
  headerAddBtn: {
    marginRight: 16,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
    alignItems: 'center',
    justifyContent: 'center',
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
  friendRow: {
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
  friendTextCol: {
    flex: 1,
    gap: 2,
  },
  friendName: {
    fontSize: 16,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  friendSubtitle: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amountAlign: {
    alignItems: 'flex-end',
    gap: 2,
  },
  balanceLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  balanceAmount: {
    fontSize: 14,
    fontWeight: '700',
  },
  settledPill: {
    backgroundColor: AppTheme.colors.surfaceSubtle,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  settledText: {
    fontSize: 12,
    fontWeight: '500',
    color: AppTheme.colors.textSecondary,
  },
});
