import React, { useCallback, useState } from 'react';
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
import { Tabs, useFocusEffect, useRouter } from 'expo-router';
import { EmptyStateView } from '@/components/EmptyStateView';
import { ErrorBanner } from '@/components/ErrorBanner';
import { FilterChipStrip, type FilterChipOption } from '@/components/FilterChipStrip';
import { SkeletonLoadingView } from '@/components/SkeletonLoadingView';
import { TintedCardSurface } from '@/components/TintedCardSurface';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import {
  AppTheme,
  formatCategoryLabel,
  getCategoryVisual,
  withAlpha,
} from '@/theme/appTheme';
import type { SelfExpenseRead, SelfExpensesSummary } from '@/types/models';
import { formatINR, parseAmount } from '@/utils/currency';
import { formatDateOnly } from '@/utils/date';

export default function SelfTabScreen() {
  const router = useRouter();
  const { selfSummary: cachedSummary, refreshAllFeeds } = useAppData();

  const [summary, setSummary] = useState<SelfExpensesSummary | null>(cachedSummary);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(cachedSummary === null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadSelfExpenses = useCallback(
    async (categoryOverride?: string | null) => {
      const targetCat =
        categoryOverride === undefined ? selectedCategory : categoryOverride;
      setIsLoading(true);
      setErrorMessage(null);
      try {
        const loaded = await ledgerService.fetchSelfExpenses({
          limit: 50,
          offset: 0,
          category: targetCat,
        });
        setSummary(loaded);
      } catch (error) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : 'Failed to load personal expenses.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [selectedCategory]
  );

  useFocusEffect(
    useCallback(() => {
      void loadSelfExpenses();
    }, [loadSelfExpenses])
  );

  const handleSelectCategory = (chipId: string) => {
    const next =
      chipId === 'all' || selectedCategory === chipId ? null : chipId;
    setSelectedCategory(next);
    void loadSelfExpenses(next);
  };

  const confirmDelete = (expense: SelfExpenseRead) => {
    Alert.alert(
      'Delete Expense?',
      `Are you sure you want to delete "${expense.description}" (${formatINR(expense.amount)})? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await ledgerService.deleteSelfExpense(expense.id);
                void Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                await loadSelfExpenses();
                await refreshAllFeeds();
              } catch (error) {
                setErrorMessage(
                  error instanceof Error
                    ? error.message
                    : 'Failed to delete expense.'
                );
              }
            })();
          },
        },
      ]
    );
  };

  const headerRight = () => (
    <Pressable
      onPress={() => router.push('/add-self-expense')}
      hitSlop={10}
      style={styles.headerAddBtn}
      accessibilityLabel="Add solo expense"
    >
      <Ionicons name="add" size={22} color={AppTheme.colors.brand} />
    </Pressable>
  );

  if (isLoading && summary === null) {
    return (
      <ScrollView style={styles.screen}>
        <Tabs.Screen options={{ headerRight }} />
        <SkeletonLoadingView showBannerCard rowCount={5} />
      </ScrollView>
    );
  }

  const expenses = summary?.expenses ?? [];
  const categories = summary?.categories ?? [];

  const categoryChipOptions: FilterChipOption[] = [
    { id: 'all', label: 'All' },
    ...categories.map((stat) => {
      const vis = getCategoryVisual(stat.category);
      return {
        id: stat.category.toLowerCase(),
        label: formatCategoryLabel(stat.category),
        subLabel: formatINR(stat.total_amount),
        icon: vis.icon,
        iconColor: vis.color,
      };
    }),
  ];

  const sectionTitle = selectedCategory
    ? `${formatCategoryLabel(selectedCategory)} Expenses (${summary?.total_count ?? expenses.length})`
    : 'Personal Expenses';

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={() => void loadSelfExpenses()}
          tintColor={AppTheme.colors.brand}
        />
      }
    >
      <Tabs.Screen options={{ headerRight }} />

      {errorMessage ? (
        <ErrorBanner
          message={errorMessage}
          onRetry={() => void loadSelfExpenses()}
        />
      ) : null}

      {summary ? <SelfSummaryBannerCard summary={summary} /> : null}

      {categories.length > 0 ? (
        <FilterChipStrip
          options={categoryChipOptions}
          selectedId={selectedCategory ?? 'all'}
          onSelect={handleSelectCategory}
        />
      ) : null}

      {expenses.length === 0 && !isLoading ? (
        <View style={styles.card}>
          <EmptyStateView
            icon="person"
            title={
              selectedCategory
                ? `No expenses in ${formatCategoryLabel(selectedCategory)}`
                : 'No solo expenses yet'
            }
            subtitle='Tap + or speak to Bolo without mentioning a friend or group (e.g. "500 petrol") to track personal spending.'
            actionTitle={selectedCategory ? undefined : 'Add Solo Expense'}
            onAction={
              selectedCategory
                ? undefined
                : () => router.push('/add-self-expense')
            }
          />
        </View>
      ) : (
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeader}>{sectionTitle}</Text>
          <View style={styles.card}>
            {expenses.map((expense, index) => (
              <SelfExpenseRow
                key={expense.id}
                expense={expense}
                isLast={index === expenses.length - 1}
                onPress={() =>
                  router.push({
                    pathname: '/edit-self-expense',
                    params: {
                      id: expense.id,
                      description: expense.description,
                      amount: String(parseAmount(expense.amount)),
                      category: (expense.category ?? 'general').toLowerCase(),
                      expenseDate: expense.expense_date,
                    },
                  })
                }
                onDelete={() => confirmDelete(expense)}
              />
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

function SelfSummaryBannerCard({ summary }: { summary: SelfExpensesSummary }) {
  const totalCategorySum = summary.categories.reduce(
    (sum, stat) => sum + Math.max(0, parseAmount(stat.total_amount)),
    0
  );

  return (
    <TintedCardSurface tint={AppTheme.colors.brand} style={styles.bannerCard}>
      <View style={styles.bannerTop}>
        <View style={styles.bannerCol}>
          <Text style={styles.bannerLabel}>This Month (Solo)</Text>
          <Text style={styles.bannerAmount}>
            {formatINR(summary.this_month_spending)}
          </Text>
        </View>

        <View style={styles.entriesCol}>
          <Text style={styles.bannerLabel}>Entries</Text>
          <Text style={styles.entriesValue}>{summary.total_count}</Text>
        </View>
      </View>

      {totalCategorySum > 0 && summary.categories.length > 0 ? (
        <View style={styles.categoryBarTrack}>
          {summary.categories.slice(0, 5).map((stat) => {
            const val = Math.max(0, parseAmount(stat.total_amount));
            const fraction = val / totalCategorySum;
            if (fraction <= 0.01) return null;
            return (
              <View
                key={stat.category}
                style={[
                  styles.categoryBarSlice,
                  {
                    flex: fraction,
                    backgroundColor: getCategoryVisual(stat.category).color,
                  },
                ]}
              />
            );
          })}
        </View>
      ) : null}

      <View style={styles.divider} />

      <View style={styles.allTimeRow}>
        <View style={styles.allTimeLeft}>
          <Ionicons
            name="wallet-outline"
            size={15}
            color={AppTheme.colors.textSecondary}
          />
          <Text style={styles.allTimeLabel}>All-time solo spend</Text>
        </View>
        <Text style={styles.allTimeAmount}>
          {formatINR(summary.total_spending)}
        </Text>
      </View>

      <Text style={styles.bannerFootnote}>
        Personal expenses don&apos;t affect friend or group balances.
      </Text>
    </TintedCardSurface>
  );
}

function SelfExpenseRow({
  expense,
  isLast,
  onPress,
  onDelete,
}: {
  expense: SelfExpenseRead;
  isLast: boolean;
  onPress: () => void;
  onDelete: () => void;
}) {
  const vis = getCategoryVisual(expense.category);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !isLast && styles.rowBorder,
        pressed && styles.rowPressed,
      ]}
    >
      <View
        style={[
          styles.iconBox,
          { backgroundColor: withAlpha(vis.color, 0.14) },
        ]}
      >
        <Ionicons name={vis.icon} size={20} color={vis.color} />
      </View>

      <View style={styles.rowTextCol}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {expense.description}
        </Text>
        <View style={styles.rowMeta}>
          <View
            style={[
              styles.catPill,
              { backgroundColor: withAlpha(vis.color, 0.13) },
            ]}
          >
            <Text style={[styles.catPillText, { color: vis.color }]}>
              {formatCategoryLabel(expense.category)}
            </Text>
          </View>
          <Text style={styles.dateText}>
            {formatDateOnly(expense.expense_date)}
          </Text>
        </View>
      </View>

      <Text style={styles.rowAmount}>{formatINR(expense.amount)}</Text>

      <Pressable
        onPress={onDelete}
        hitSlop={8}
        style={styles.deleteBtn}
        accessibilityLabel={`Delete ${expense.description}`}
      >
        <Ionicons
          name="trash-outline"
          size={16}
          color={AppTheme.colors.owedNegative}
        />
      </Pressable>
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
  bannerCard: {
    padding: 16,
    gap: 13,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  bannerCol: {
    gap: 4,
  },
  bannerLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
  },
  bannerAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: AppTheme.colors.brand,
  },
  entriesCol: {
    alignItems: 'flex-end',
    gap: 4,
  },
  entriesValue: {
    fontSize: 20,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  categoryBarTrack: {
    flexDirection: 'row',
    height: 6,
    gap: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  categoryBarSlice: {
    height: 6,
    borderRadius: 999,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: AppTheme.colors.border,
  },
  allTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  allTimeLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  allTimeLabel: {
    fontSize: 13,
    color: AppTheme.colors.textSecondary,
  },
  allTimeAmount: {
    fontSize: 15,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  bannerFootnote: {
    fontSize: 11,
    color: AppTheme.colors.textTertiary,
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
  rowTextCol: {
    flex: 1,
    gap: 4,
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: '500',
    color: AppTheme.colors.textPrimary,
  },
  rowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  catPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  catPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  dateText: {
    fontSize: 11,
    color: AppTheme.colors.textSecondary,
  },
  rowAmount: {
    fontSize: 15,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  deleteBtn: {
    padding: 4,
  },
});
