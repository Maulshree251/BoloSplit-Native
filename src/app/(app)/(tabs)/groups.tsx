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
import { EmptyStateView } from '@/components/EmptyStateView';
import { ErrorBanner } from '@/components/ErrorBanner';
import { SearchBar } from '@/components/SearchBar';
import { SkeletonLoadingView } from '@/components/SkeletonLoadingView';
import { useAppData } from '@/context/AppDataContext';
import { AppTheme, getAvatarColor, withAlpha } from '@/theme/appTheme';
import type { GroupRead } from '@/types/models';

export default function GroupsTabScreen() {
  const router = useRouter();
  const { groups, isRefreshingAll, feedError, refreshAllFeeds } = useAppData();
  const [searchText, setSearchText] = useState('');

  useEffect(() => {
    if (groups.length === 0 && !isRefreshingAll) {
      void refreshAllFeeds();
    }
    // Load once if empty on tab entry; pull-to-refresh handles manual reloads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredGroups = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return groups;
    return groups.filter(
      (g) =>
        g.name.toLowerCase().includes(query) ||
        g.invite_code.toLowerCase().includes(query)
    );
  }, [groups, searchText]);

  const headerRight = () => (
    <Pressable
      onPress={() => router.push('/create-or-join-group')}
      hitSlop={10}
      style={styles.headerAddBtn}
      accessibilityLabel="Create or join group"
    >
      <Ionicons name="add" size={22} color={AppTheme.colors.brand} />
    </Pressable>
  );

  if (isRefreshingAll && groups.length === 0) {
    return (
      <ScrollView style={styles.screen}>
        <Tabs.Screen options={{ headerRight }} />
        <SkeletonLoadingView showBannerCard={false} rowCount={5} />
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
      <Tabs.Screen options={{ headerRight }} />

      <SearchBar
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Search groups or invite codes"
      />

      {feedError ? (
        <ErrorBanner message={feedError} onRetry={() => void refreshAllFeeds()} />
      ) : null}

      {groups.length === 0 && !isRefreshingAll ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="people-circle"
            title="No groups yet"
            subtitle="Create a trip or flat group, or join one with a 6-character invite code."
            actionTitle="Create or Join Group"
            onAction={() => router.push('/create-or-join-group')}
          />
        </View>
      ) : filteredGroups.length === 0 ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="search"
            title="No matching groups"
            subtitle="Try a different group name or invite code."
          />
        </View>
      ) : (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>
            Your Groups ({filteredGroups.length})
          </Text>
          <View style={styles.card}>
            {filteredGroups.map((group, index) => (
              <GroupRow
                key={group.id}
                group={group}
                isLast={index === filteredGroups.length - 1}
                onPress={() =>
                  router.push({
                    pathname: '/group/[id]',
                    params: {
                      id: group.id,
                      name: group.name,
                      inviteCode: group.invite_code,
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

function GroupRow({
  group,
  isLast,
  onPress,
}: {
  group: GroupRead;
  isLast: boolean;
  onPress: () => void;
}) {
  const tint = getAvatarColor(group.name);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.groupRow,
        !isLast && styles.rowBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <View style={[styles.groupIconBox, { backgroundColor: withAlpha(tint, 0.16) }]}>
        <Ionicons name="people" size={20} color={tint} />
      </View>

      <View style={styles.groupTextCol}>
        <Text style={styles.groupName} numberOfLines={1}>
          {group.name}
        </Text>
        <View style={styles.codePill}>
          <Text style={styles.codeText}>Code: {group.invite_code}</Text>
        </View>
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
  groupRow: {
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
  groupIconBox: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupTextCol: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 5,
  },
  groupName: {
    fontSize: 16,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  codePill: {
    backgroundColor: AppTheme.colors.surfaceSubtle,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  codeText: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'monospace',
    color: AppTheme.colors.textSecondary,
  },
});
