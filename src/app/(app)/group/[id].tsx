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
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { BoloPressable } from '@/components/BoloPressable';
import { EmptyStateView } from '@/components/EmptyStateView';
import { ErrorBanner } from '@/components/ErrorBanner';
import { SkeletonLoadingView } from '@/components/SkeletonLoadingView';
import { TimelineRow } from '@/components/TimelineRow';
import { TintedCardSurface } from '@/components/TintedCardSurface';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import { useAppData } from '@/context/AppDataContext';
import { useAuth } from '@/context/AuthContext';
import { ledgerService } from '@/services/appServices';
import { AppTheme, getBalanceColor, withAlpha } from '@/theme/appTheme';
import {
  resolveDisplayName,
  type BalanceSummary,
  type GroupActivityFeed,
  type GroupDetailRead,
} from '@/types/models';
import { formatINR, parseAmount } from '@/utils/currency';

export default function GroupDetailScreen() {
  const router = useRouter();
  const { id: groupId, name: initialName, inviteCode: initialInvite } =
    useLocalSearchParams<{ id: string; name?: string; inviteCode?: string }>();

  const { user } = useAuth();
  const { refreshAllFeeds } = useAppData();

  const [detail, setDetail] = useState<GroupDetailRead | null>(null);
  const [feed, setFeed] = useState<GroupActivityFeed | null>(null);
  const [groupBalances, setGroupBalances] = useState<BalanceSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const loadGroupData = useCallback(async () => {
    if (!groupId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [loadedDetail, loadedFeed, loadedBalances] = await Promise.all([
        ledgerService.fetchGroupDetail(groupId),
        ledgerService.fetchGroupFeed(groupId, 50, 0),
        ledgerService.fetchBalances(groupId),
      ]);
      setDetail(loadedDetail);
      setFeed(loadedFeed);
      setGroupBalances(loadedBalances);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to load group details.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [groupId]);

  useFocusEffect(
    useCallback(() => {
      void loadGroupData();
    }, [loadGroupData])
  );

  const groupName = detail?.name ?? feed?.group_name ?? initialName ?? 'Group';
  const inviteCode = detail?.invite_code ?? initialInvite ?? '';
  const members = useMemo(() => detail?.members ?? [], [detail]);
  const totalSpending = parseAmount(detail?.total_spending ?? feed?.total_spending ?? 0);

  const groupParticipants = useMemo(() => {
    const callerEmail = user?.email.toLowerCase();
    return members.map((m) => ({
      id: m.user_id,
      name: resolveDisplayName(m.name, m.nickname),
      isCurrentUser: Boolean(callerEmail && m.email.toLowerCase() === callerEmail),
    }));
  }, [members, user?.email]);

  const knownNamesMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const m of members) {
      map[m.user_id] = resolveDisplayName(m.name, m.nickname);
    }
    return map;
  }, [members]);

  const handleCopyInvite = async () => {
    if (!inviteCode) return;
    await Clipboard.setStringAsync(inviteCode);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2000);
  };

  const openManualExpense = () => {
    if (groupParticipants.length === 0) return;
    router.push({
      pathname: '/manual-expense',
      params: {
        groupId,
        groupName,
        participantsJson: JSON.stringify(groupParticipants),
      },
    });
  };

  const confirmDeleteExpense = (expenseId: string) => {
    Alert.alert(
      'Delete Expense?',
      'This will remove the expense and recalculate group balances.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await ledgerService.deleteExpense(expenseId);
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await loadGroupData();
                await refreshAllFeeds();
              } catch (error) {
                setErrorMessage(
                  error instanceof Error ? error.message : 'Failed to delete expense.'
                );
              }
            })();
          },
        },
      ]
    );
  };

  const confirmUndoSettlement = (settlementId: string) => {
    Alert.alert(
      'Undo Settlement?',
      'This will remove the payment record and restore previous balances.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Undo',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await ledgerService.deleteSettlement(settlementId);
                void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                await loadGroupData();
                await refreshAllFeeds();
              } catch (error) {
                setErrorMessage(
                  error instanceof Error ? error.message : 'Failed to undo settlement.'
                );
              }
            })();
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={isLoading && detail !== null}
          onRefresh={() => void loadGroupData()}
          tintColor={AppTheme.colors.brand}
        />
      }
    >
      <Stack.Screen
        options={{
          title: groupName,
          headerRight: () => (
            <Pressable
              onPress={openManualExpense}
              disabled={groupParticipants.length === 0}
              hitSlop={10}
              style={groupParticipants.length === 0 ? styles.disabledOpacity : undefined}
              accessibilityLabel="Add group expense"
            >
              <Ionicons name="add" size={24} color={AppTheme.colors.brand} />
            </Pressable>
          ),
        }}
      />

      {isLoading && detail === null ? (
        <SkeletonLoadingView showBannerCard rowCount={5} />
      ) : (
        <>
          {errorMessage ? (
            <ErrorBanner message={errorMessage} onRetry={() => void loadGroupData()} />
          ) : null}

          {/* Header Summary Card */}
          <TintedCardSurface tint={AppTheme.colors.brand} style={styles.headerCard}>
            <View style={styles.headerTopRow}>
              <View style={styles.spendCol}>
                <Text style={styles.spendLabel}>Total Group Spending</Text>
                <Text style={styles.spendAmount}>{formatINR(totalSpending)}</Text>
              </View>

              {inviteCode ? (
                <BoloPressable onPress={() => void handleCopyInvite()} pressScale={0.94}>
                  <View
                    style={[
                      styles.invitePill,
                      {
                        backgroundColor: withAlpha(
                          copiedInvite
                            ? AppTheme.colors.owedPositive
                            : AppTheme.colors.brand,
                          0.14
                        ),
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.inviteCodeText,
                        {
                          color: copiedInvite
                            ? AppTheme.colors.owedPositive
                            : AppTheme.colors.brand,
                        },
                      ]}
                    >
                      {copiedInvite ? 'Copied!' : inviteCode}
                    </Text>
                    <Ionicons
                      name={copiedInvite ? 'checkmark' : 'copy-outline'}
                      size={13}
                      color={
                        copiedInvite
                          ? AppTheme.colors.owedPositive
                          : AppTheme.colors.brand
                      }
                    />
                  </View>
                </BoloPressable>
              ) : null}
            </View>

            <View style={styles.ctaRow}>
              <BoloPressable
                style={styles.flex}
                haptic="medium"
                onPress={() =>
                  router.push({
                    pathname: '/voice',
                    params: { groupId, groupName },
                  })
                }
              >
                <LinearGradient
                  colors={AppTheme.gradients.brand}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.primaryCta}
                >
                  <Ionicons name="mic" size={16} color="#FFFFFF" />
                  <Text style={styles.primaryCtaText}>Bolo in Group</Text>
                </LinearGradient>
              </BoloPressable>

              <BoloPressable
                style={styles.flex}
                haptic="light"
                disabled={members.length === 0}
                onPress={openManualExpense}
              >
                <View style={styles.secondaryCta}>
                  <Ionicons name="add-circle" size={16} color={AppTheme.colors.brand} />
                  <Text style={styles.secondaryCtaText}>Add Manual</Text>
                </View>
              </BoloPressable>
            </View>
          </TintedCardSurface>

          {/* Members Roster */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeader}>Members ({members.length})</Text>
            <View style={styles.card}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.membersScroll}
              >
                {members.map((member) => {
                  const display = resolveDisplayName(member.name, member.nickname);
                  return (
                    <View key={member.user_id} style={styles.memberItem}>
                      <UserAvatarBadge name={display} size={44} />
                      <Text style={styles.memberName} numberOfLines={1}>
                        {display}
                      </Text>
                    </View>
                  );
                })}

                <BoloPressable
                  haptic="light"
                  pressScale={0.92}
                  onPress={() =>
                    router.push({
                      pathname: '/add-group-member',
                      params: { groupId },
                    })
                  }
                >
                  <View style={styles.memberItem}>
                    <View style={styles.addMemberCircle}>
                      <Ionicons name="add" size={20} color={AppTheme.colors.brand} />
                    </View>
                    <Text style={styles.addMemberLabel}>Add</Text>
                  </View>
                </BoloPressable>
              </ScrollView>
            </View>
          </View>

          {/* Group Balances */}
          {groupBalances && groupBalances.balances.length > 0 ? (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeader}>Group Balances</Text>
              <View style={styles.card}>
                {groupBalances.balances.map((bal, index, arr) => {
                  const net = parseAmount(bal.net_balance);
                  const display = resolveDisplayName(bal.user_name, bal.nickname);
                  const hasDistinctNick =
                    Boolean(bal.nickname?.trim()) &&
                    bal.nickname!.trim().toLowerCase() !==
                      bal.user_name.trim().toLowerCase();

                  return (
                    <View
                      key={bal.user_id}
                      style={[
                        styles.balanceRow,
                        index < arr.length - 1 && styles.rowBorder,
                      ]}
                    >
                      <UserAvatarBadge
                        name={display}
                        size={34}
                        ringColor={net === 0 ? null : getBalanceColor(net)}
                      />
                      <View style={styles.balanceNameCol}>
                        <Text style={styles.balanceName}>{display}</Text>
                        {hasDistinctNick ? (
                          <Text style={styles.balanceSub}>{bal.user_name}</Text>
                        ) : null}
                      </View>
                      {net > 0 ? (
                        <Text
                          style={[
                            styles.balanceAmt,
                            { color: AppTheme.colors.owedPositive },
                          ]}
                        >
                          owes you {formatINR(net)}
                        </Text>
                      ) : net < 0 ? (
                        <Text
                          style={[
                            styles.balanceAmt,
                            { color: AppTheme.colors.owedNegative },
                          ]}
                        >
                          you owe {formatINR(Math.abs(net))}
                        </Text>
                      ) : (
                        <Text style={styles.settledText}>settled up</Text>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Group Timeline */}
          {!feed?.timeline?.length && !isLoading ? (
            <View style={styles.card}>
              <EmptyStateView
                icon="receipt"
                title="No group expenses yet"
                subtitle={`Tap Bolo in Group or Add Manual to split bills with ${groupName}.`}
              />
            </View>
          ) : (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeader}>Group Timeline</Text>
              <View style={styles.card}>
                {(feed?.timeline ?? []).map((item, index, arr) => {
                  const isSettlement = item.type.toUpperCase() === 'SETTLEMENT';
                  return (
                    <View
                      key={item.id}
                      style={index < arr.length - 1 ? styles.rowBorder : undefined}
                    >
                      <TimelineRow
                        item={item}
                        showTotalWhenNeutral
                        onPress={
                          isSettlement
                            ? undefined
                            : () =>
                                router.push({
                                  pathname: '/expense/[id]',
                                  params: {
                                    id: item.id,
                                    knownNamesJson: JSON.stringify(knownNamesMap),
                                  },
                                })
                        }
                        onDeleteExpense={
                          isSettlement
                            ? undefined
                            : () => confirmDeleteExpense(item.id)
                        }
                        onUndoSettlement={
                          isSettlement
                            ? () => confirmUndoSettlement(item.id)
                            : undefined
                        }
                      />
                    </View>
                  );
                })}
              </View>
            </View>
          )}
        </>
      )}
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
    paddingBottom: 40,
    gap: 16,
  },
  flex: {
    flex: 1,
  },
  disabledOpacity: {
    opacity: 0.4,
  },
  headerCard: {
    padding: 16,
    gap: 14,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  spendCol: {
    gap: 4,
  },
  spendLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: AppTheme.colors.textSecondary,
  },
  spendAmount: {
    fontSize: 28,
    fontWeight: '800',
    color: AppTheme.colors.textPrimary,
  },
  invitePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  inviteCodeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryCtaText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: withAlpha(AppTheme.colors.brand, 0.14),
  },
  secondaryCtaText: {
    fontSize: 14,
    fontWeight: '700',
    color: AppTheme.colors.brand,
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
  membersScroll: {
    flexDirection: 'row',
    gap: 14,
    padding: 14,
  },
  memberItem: {
    alignItems: 'center',
    gap: 5,
    width: 64,
  },
  memberName: {
    fontSize: 11,
    fontWeight: '500',
    color: AppTheme.colors.textPrimary,
    textAlign: 'center',
  },
  addMemberCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: AppTheme.colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addMemberLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: AppTheme.colors.brand,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
  },
  balanceNameCol: {
    flex: 1,
    gap: 1,
  },
  balanceName: {
    fontSize: 15,
    fontWeight: '500',
    color: AppTheme.colors.textPrimary,
  },
  balanceSub: {
    fontSize: 11,
    color: AppTheme.colors.textSecondary,
  },
  balanceAmt: {
    fontSize: 13,
    fontWeight: '600',
  },
  settledText: {
    fontSize: 13,
    color: AppTheme.colors.textSecondary,
  },
});
