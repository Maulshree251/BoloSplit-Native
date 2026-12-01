import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { EmptyStateView } from '@/components/EmptyStateView';
import { ErrorBanner } from '@/components/ErrorBanner';
import { FilterChipStrip, type FilterChipOption } from '@/components/FilterChipStrip';
import { SearchBar } from '@/components/SearchBar';
import { SkeletonLoadingView } from '@/components/SkeletonLoadingView';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, getCategoryVisual, withAlpha } from '@/theme/appTheme';
import {
  buildActivityEntries,
  filterActivityEntries,
  groupActivityByDate,
  type ActivityFeedEntry,
  type ActivityFilter,
} from '@/utils/activity';
import { formatINR } from '@/utils/currency';
import { formatDateOnly } from '@/utils/date';

const ACTIVITY_FILTER_OPTIONS: FilterChipOption[] = [
  { id: 'all', label: 'All' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'settlements', label: 'Settlements' },
];

export default function ActivityTabScreen() {
  const router = useRouter();
  const {
    expenses,
    settlements,
    friends,
    isRefreshingAll,
    feedError,
    refreshAllFeeds,
  } = useAppData();

  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [searchText, setSearchText] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (expenses.length === 0 && settlements.length === 0 && !isRefreshingAll) {
        void refreshAllFeeds();
      }
    }, [expenses.length, settlements.length, isRefreshingAll, refreshAllFeeds])
  );

  const entries = useMemo(
    () => buildActivityEntries(expenses, settlements, friends),
    [expenses, settlements, friends]
  );

  const filteredEntries = useMemo(
    () => filterActivityEntries(entries, filter, searchText),
    [entries, filter, searchText]
  );

  const groupedSections = useMemo(
    () => groupActivityByDate(filteredEntries),
    [filteredEntries]
  );

  const confirmDeleteOrUndo = (entry: ActivityFeedEntry) => {
    const isSettlement = entry.kind === 'settlement';
    Alert.alert(
      isSettlement ? 'Undo Settlement?' : 'Delete Expense?',
      isSettlement
        ? 'This will remove the settlement record and restore previous balances.'
        : `Are you sure you want to delete "${entry.title}" (${formatINR(entry.amount)})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: isSettlement ? 'Undo' : 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setLocalError(null);
              try {
                if (isSettlement) {
                  await ledgerService.deleteSettlement(entry.id);
                } else {
                  await ledgerService.deleteExpense(entry.id);
                }
                void Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                await refreshAllFeeds();
              } catch (error) {
                setLocalError(
                  error instanceof Error
                    ? error.message
                    : 'Failed to remove activity item.'
                );
              }
            })();
          },
        },
      ]
    );
  };

  if (isRefreshingAll && entries.length === 0) {
    return (
      <ScrollView style={styles.screen}>
        <SkeletonLoadingView showBannerCard={false} rowCount={6} />
      </ScrollView>
    );
  }

  const displayError = localError ?? feedError;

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
      <SearchBar
        value={searchText}
        onChangeText={setSearchText}
        placeholder="Search expenses or settlements"
      />

      {displayError ? (
        <ErrorBanner
          message={displayError}
          onRetry={() => {
            setLocalError(null);
            void refreshAllFeeds();
          }}
        />
      ) : null}

      {entries.length > 0 ? (
        <FilterChipStrip
          options={ACTIVITY_FILTER_OPTIONS}
          selectedId={filter}
          onSelect={(id) => setFilter(id as ActivityFilter)}
        />
      ) : null}

      {entries.length === 0 && !isRefreshingAll ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="receipt"
            title="No activity yet"
            subtitle="Your voice expenses and settlements will appear here in chronological order."
          />
        </View>
      ) : filteredEntries.length === 0 ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="search"
            title="No matching activity"
            subtitle="Try clearing your search or switching the filter."
          />
        </View>
      ) : (
        groupedSections.map((section) => (
          <View key={section.title} style={styles.sectionBlock}>
            <Text style={styles.sectionHeader}>{section.title}</Text>
            <View style={styles.card}>
              {section.entries.map((entry, index) => (
                <ActivityRow
                  key={`${entry.kind}-${entry.id}`}
                  entry={entry}
                  isLast={index === section.entries.length - 1}
                  onPress={
                    entry.kind === 'expense'
                      ? () =>
                          router.push({
                            pathname: '/expense/[id]',
                            params: { id: entry.id },
                          })
                      : undefined
                  }
                  onDeleteOrUndo={() => confirmDeleteOrUndo(entry)}
                />
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function ActivityRow({
  entry,
  isLast,
  onPress,
  onDeleteOrUndo,
}: {
  entry: ActivityFeedEntry;
  isLast: boolean;
  onPress?: () => void;
  onDeleteOrUndo: () => void;
}) {
  const isSettlement = entry.kind === 'settlement';
  const vis = getCategoryVisual(entry.category);
  const iconColor = isSettlement ? AppTheme.colors.owedPositive : vis.color;
  const iconName = isSettlement ? 'checkmark-done-circle' : vis.icon;

  const inner = (
    <View style={[styles.row, !isLast && styles.rowBorder]}>
      <View
        style={[
          styles.iconBox,
          { backgroundColor: withAlpha(iconColor, 0.14) },
        ]}
      >
        <Ionicons name={iconName} size={20} color={iconColor} />
      </View>

      <View style={styles.textCol}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {entry.title}
        </Text>
        <Text style={styles.rowSubtitle} numberOfLines={1}>
          {entry.subtitle}
        </Text>
        <Text style={styles.rowDate}>{formatDateOnly(entry.date)}</Text>
      </View>

      <View style={styles.rightCol}>
        <Text
          style={[
            styles.amountText,
            {
              color: isSettlement
                ? AppTheme.colors.owedPositive
                : AppTheme.colors.textPrimary,
            },
          ]}
        >
          {formatINR(entry.amount)}
        </Text>

        <Pressable
          onPress={onDeleteOrUndo}
          hitSlop={8}
          style={styles.actionBtn}
          accessibilityLabel={
            isSettlement ? 'Undo settlement' : 'Delete expense'
          }
        >
          <Ionicons
            name={isSettlement ? 'arrow-undo' : 'trash-outline'}
            size={15}
            color={AppTheme.colors.owedNegative}
          />
        </Pressable>

        {!isSettlement ? (
          <Ionicons
            name="chevron-forward"
            size={15}
            color={AppTheme.colors.textTertiary}
          />
        ) : null}
      </View>
    </View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => pressed && styles.rowPressed}
      >
        {inner}
      </Pressable>
    );
  }

  return inner;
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
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  rowSubtitle: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  rowDate: {
    fontSize: 11,
    color: AppTheme.colors.textTertiary,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  amountText: {
    fontSize: 14,
    fontWeight: '700',
  },
  actionBtn: {
    padding: 4,
  },
});
