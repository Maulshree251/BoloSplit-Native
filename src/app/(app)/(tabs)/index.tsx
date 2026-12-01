import React, { useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BalanceBannerCard } from '@/components/BalanceBannerCard';
import { EmptyStateView } from '@/components/EmptyStateView';
import { ErrorBanner } from '@/components/ErrorBanner';
import { FilterChipStrip, type FilterChipOption } from '@/components/FilterChipStrip';
import { SkeletonLoadingView } from '@/components/SkeletonLoadingView';
import { useAppData } from '@/context/AppDataContext';
import { AppTheme } from '@/theme/appTheme';

const FRIEND_FILTER_OPTIONS: FilterChipOption[] = [
  { id: 'all', label: 'All' },
  { id: 'owedToYou', label: 'Owed to you' },
  { id: 'youOwe', label: 'You owe' },
  { id: 'settled', label: 'Settled' },
];

export default function FriendsTabScreen() {
  const { balanceSummary, isRefreshingAll, feedError, refreshAllFeeds } = useAppData();
  const [filterId, setFilterId] = useState('all');

  useEffect(() => {
    if (balanceSummary === null) {
      void refreshAllFeeds();
    }
  }, [balanceSummary, refreshAllFeeds]);

  if (isRefreshingAll && balanceSummary === null) {
    return (
      <ScrollView style={styles.screen}>
        <SkeletonLoadingView showBannerCard rowCount={5} />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshingAll}
          onRefresh={() => void refreshAllFeeds()}
          tintColor={AppTheme.colors.brand}
        />
      }
    >
      {feedError ? (
        <ErrorBanner message={feedError} onRetry={() => void refreshAllFeeds()} />
      ) : null}

      {balanceSummary ? <BalanceBannerCard summary={balanceSummary} /> : null}

      <FilterChipStrip
        options={FRIEND_FILTER_OPTIONS}
        selectedId={filterId}
        onSelect={setFilterId}
      />

      <View style={styles.previewCard}>
        <EmptyStateView
          icon="people"
          title="Friends Ledger Ready"
          subtitle="Step 4 will wire searchable friend rows, Add Friend, Friend Detail timelines, and Settle Up here."
        />
        <Text style={styles.filterPreview}>Active filter: {filterId}</Text>
      </View>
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
    gap: 16,
  },
  previewCard: {
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: AppTheme.colors.border,
    paddingBottom: 16,
  },
  filterPreview: {
    textAlign: 'center',
    fontSize: 12,
    color: AppTheme.colors.textTertiary,
  },
});
