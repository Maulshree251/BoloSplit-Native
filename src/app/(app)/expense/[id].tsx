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
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { BoloPressable } from '@/components/BoloPressable';
import { ErrorBanner } from '@/components/ErrorBanner';
import { LoadingOverlay } from '@/components/LoadingOverlay';
import { SkeletonLoadingView } from '@/components/SkeletonLoadingView';
import { TintedCardSurface } from '@/components/TintedCardSurface';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import { useAppData } from '@/context/AppDataContext';
import { ledgerService } from '@/services/appServices';
import {
  AppTheme,
  formatCategoryLabel,
  getAvatarColor,
  getCategoryVisual,
  withAlpha,
} from '@/theme/appTheme';
import { resolveDisplayName, type ExpenseRead } from '@/types/models';
import { formatINR, parseAmount } from '@/utils/currency';
import { formatDateOnly } from '@/utils/date';

/**
 * Expense detail screen displaying category banner, proportional split bars,
 * Edit sheet link, and Delete confirmation, matching iOS ExpenseDetailView.
 */
export default function ExpenseDetailScreen() {
  const router = useRouter();
  const { id: expenseId, knownNamesJson } = useLocalSearchParams<{
    id: string;
    knownNamesJson?: string;
  }>();

  const { friends, refreshAllFeeds } = useAppData();

  const [expense, setExpense] = useState<ExpenseRead | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const paramNames = useMemo<Record<string, string>>(() => {
    if (!knownNamesJson) return {};
    try {
      return JSON.parse(knownNamesJson) as Record<string, string>;
    } catch {
      return {};
    }
  }, [knownNamesJson]);

  const loadDetail = useCallback(async () => {
    if (!expenseId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const loaded = await ledgerService.fetchExpenseDetail(expenseId);
      setExpense(loaded);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to load expense details.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [expenseId]);

  useFocusEffect(
    useCallback(() => {
      void loadDetail();
    }, [loadDetail])
  );

  const knownUserNames = useMemo(() => {
    const map: Record<string, string> = { ...paramNames };
    for (const f of friends) {
      map[f.friend_id] = resolveDisplayName(f.friend_name, f.nickname);
      map[f.user_id] = 'You';
    }
    if (expense?.payer_name && !map[expense.payer_id]) {
      map[expense.payer_id] = expense.payer_name;
    }
    return map;
  }, [paramNames, friends, expense]);

  const resolveSplitName = (userId: string): string => {
    if (knownUserNames[userId]) return knownUserNames[userId];
    if (expense && userId === expense.payer_id && expense.payer_name) {
      return expense.payer_name;
    }
    return `Member (${userId.slice(0, 4)})`;
  };

  const confirmDelete = () => {
    if (!expense) return;
    Alert.alert(
      'Delete this expense?',
      'This will remove the expense and recalculate all affected balances.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Expense',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setIsDeleting(true);
              setErrorMessage(null);
              try {
                await ledgerService.deleteExpense(expense.id);
                await refreshAllFeeds();
                void Haptics.notificationAsync(
                  Haptics.NotificationFeedbackType.Success
                );
                router.back();
              } catch (error) {
                setErrorMessage(
                  error instanceof Error
                    ? error.message
                    : 'Failed to delete expense.'
                );
              } finally {
                setIsDeleting(false);
              }
            })();
          },
        },
      ]
    );
  };

  const catVisual = getCategoryVisual(expense?.category);
  const totalAmount = parseAmount(expense?.amount);

  return (
    <View style={styles.root}>
      <Stack.Screen
        options={{
          title: 'Expense Details',
          headerRight: expense
            ? () => (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/edit-expense',
                      params: {
                        id: expense.id,
                        description: expense.description,
                        amount: String(parseAmount(expense.amount)),
                        category: (expense.category ?? 'general').toLowerCase(),
                        expenseDate: expense.expense_date,
                      },
                    })
                  }
                  hitSlop={8}
                >
                  <Text style={styles.headerEditBtn}>Edit</Text>
                </Pressable>
              )
            : undefined,
        }}
      />

      {isLoading && expense === null ? (
        <ScrollView style={styles.screen}>
          <SkeletonLoadingView showBannerCard rowCount={3} />
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={() => void loadDetail()}
              tintColor={AppTheme.colors.brand}
            />
          }
        >
          {errorMessage ? (
            <ErrorBanner message={errorMessage} onRetry={() => void loadDetail()} />
          ) : null}

          {expense ? (
            <>
              <TintedCardSurface tint={catVisual.color} style={styles.headerCard}>
                <View style={styles.headerTop}>
                  <View
                    style={[
                      styles.iconBox,
                      { backgroundColor: withAlpha(catVisual.color, 0.16) },
                    ]}
                  >
                    <Ionicons
                      name={catVisual.icon}
                      size={24}
                      color={catVisual.color}
                    />
                  </View>

                  <View style={styles.headerTitleCol}>
                    <Text style={styles.description}>{expense.description}</Text>
                    <View
                      style={[
                        styles.catBadge,
                        { backgroundColor: withAlpha(catVisual.color, 0.14) },
                      ]}
                    >
                      <Text style={[styles.catBadgeText, { color: catVisual.color }]}>
                        {formatCategoryLabel(expense.category)}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.divider} />

                <View style={styles.metaRow}>
                  <View style={styles.metaLeft}>
                    <Text style={styles.metaLabel}>Total Amount</Text>
                    <Text style={styles.totalValue}>
                      {formatINR(expense.amount)}
                    </Text>
                  </View>

                  <View style={styles.metaRight}>
                    <Text style={styles.payerText}>
                      Paid by {expense.payer_name ?? 'Member'}
                    </Text>
                    <Text style={styles.dateText}>
                      {formatDateOnly(expense.expense_date)}
                    </Text>
                  </View>
                </View>
              </TintedCardSurface>

              <View style={styles.sectionBlock}>
                <Text style={styles.sectionHeader}>Split Breakdown</Text>
                <View style={styles.card}>
                  {expense.splits.length === 0 ? (
                    <Text style={styles.emptySplits}>
                      No individual splits recorded.
                    </Text>
                  ) : (
                    expense.splits.map((split, index) => {
                      const name = resolveSplitName(split.user_id);
                      const owed = parseAmount(split.owed_amount);
                      const ratio =
                        totalAmount > 0
                          ? Math.min(Math.max(owed / totalAmount, 0), 1)
                          : 0;
                      const barColor = getAvatarColor(name);

                      return (
                        <View
                          key={split.id}
                          style={[
                            styles.splitItem,
                            index < expense.splits.length - 1 && styles.rowBorder,
                          ]}
                        >
                          <View style={styles.splitRow}>
                            <UserAvatarBadge name={name} size={36} />
                            <View style={styles.splitNameCol}>
                              <Text style={styles.splitName}>{name}</Text>
                              <Text style={styles.splitType}>
                                {formatCategoryLabel(split.split_type)}
                              </Text>
                            </View>
                            <View style={styles.splitAmountCol}>
                              <Text style={styles.splitAmount}>
                                {formatINR(owed)}
                              </Text>
                              <Text style={styles.splitPct}>
                                {Math.round(ratio * 100)}%
                              </Text>
                            </View>
                          </View>

                          <View style={styles.barTrack}>
                            <View
                              style={[
                                styles.barFill,
                                {
                                  width: `${Math.max(4, Math.round(ratio * 100))}%`,
                                  backgroundColor: barColor,
                                },
                              ]}
                            />
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              </View>

              <BoloPressable
                onPress={confirmDelete}
                disabled={isDeleting}
                haptic="medium"
              >
                <View style={styles.deleteCard}>
                  <Ionicons name="trash" size={16} color={AppTheme.colors.danger} />
                  <Text style={styles.deleteText}>Delete Expense</Text>
                </View>
              </BoloPressable>
            </>
          ) : null}
        </ScrollView>
      )}

      <LoadingOverlay visible={isDeleting} message="Deleting expense..." />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: AppTheme.colors.background,
  },
  screen: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  headerEditBtn: {
    fontSize: 16,
    fontWeight: '600',
    color: AppTheme.colors.brand,
  },
  headerCard: {
    padding: 16,
    gap: 14,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 6,
  },
  description: {
    fontSize: 20,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  catBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  catBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: AppTheme.colors.border,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaLeft: {
    gap: 2,
  },
  metaLabel: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  totalValue: {
    fontSize: 26,
    fontWeight: '800',
    color: AppTheme.colors.textPrimary,
  },
  metaRight: {
    alignItems: 'flex-end',
    gap: 2,
  },
  payerText: {
    fontSize: 14,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  dateText: {
    fontSize: 12,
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
  emptySplits: {
    padding: 16,
    color: AppTheme.colors.textSecondary,
    fontSize: 14,
  },
  splitItem: {
    padding: 14,
    gap: 9,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  splitNameCol: {
    flex: 1,
    gap: 2,
  },
  splitName: {
    fontSize: 15,
    fontWeight: '600',
    color: AppTheme.colors.textPrimary,
  },
  splitType: {
    fontSize: 11,
    color: AppTheme.colors.textSecondary,
  },
  splitAmountCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  splitAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  splitPct: {
    fontSize: 11,
    color: AppTheme.colors.textSecondary,
  },
  barTrack: {
    height: 4,
    borderRadius: 999,
    backgroundColor: AppTheme.colors.surfaceSubtle,
    overflow: 'hidden',
  },
  barFill: {
    height: 4,
    borderRadius: 999,
  },
  deleteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: AppTheme.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: withAlpha(AppTheme.colors.danger, 0.25),
    paddingVertical: 15,
  },
  deleteText: {
    fontSize: 15,
    fontWeight: '700',
    color: AppTheme.colors.danger,
  },
});
