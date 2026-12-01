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
import { ledgerService } from '@/services/appServices';
import { AppTheme, getBalanceColor } from '@/theme/appTheme';
import { resolveDisplayName, type BilateralActivityFeed } from '@/types/models';
import { formatINR, parseAmount } from '@/utils/currency';

export default function FriendDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    id: string;
    name?: string;
    nickname?: string;
    netBalance?: string;
    aliases?: string;
  }>();

  const friendId = params.id;
  const { friends, refreshAllFeeds } = useAppData();

  const [feed, setFeed] = useState<BilateralActivityFeed | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadFeed = useCallback(async () => {
    if (!friendId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await ledgerService.fetchBilateralFeed(friendId, 50, 0);
      setFeed(data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Failed to load friend activity.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [friendId]);

  useFocusEffect(
    useCallback(() => {
      void loadFeed();
    }, [loadFeed])
  );

  const matchedFriend = friends.find((f) => f.friend_id === friendId);
  const accountName = feed?.friend_name ?? matchedFriend?.friend_name ?? params.name ?? 'Friend';
  const nickname = feed?.nickname ?? matchedFriend?.nickname ?? (params.nickname || null);
  const displayName = resolveDisplayName(accountName, nickname);
  const netBalance = feed
    ? parseAmount(feed.net_balance)
    : parseAmount(params.netBalance ?? '0');

  const aliases =
    matchedFriend?.aliases ??
    (params.aliases ? params.aliases.split(',').filter(Boolean) : []);

  const netTint = getBalanceColor(netBalance);

  const summaryText =
    feed?.summary_text ||
    (netBalance > 0
      ? `${accountName} owes you ${formatINR(netBalance)}`
      : netBalance < 0
        ? `You owe ${accountName} ${formatINR(Math.abs(netBalance))}`
        : 'All settled up!');

  const openSettleUp = () => {
    router.push({
      pathname: '/settle-up',
      params: {
        friendId,
        friendName: displayName,
        netBalance: String(netBalance),
      },
    });
  };

  const confirmUndoSettlement = (settlementId: string) => {
    Alert.alert(
      'Undo Settlement?',
      'This will remove the payment record and restore the previous balance.',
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
                await loadFeed();
                await refreshAllFeeds();
              } catch (error) {
                setErrorMessage(
                  error instanceof Error
                    ? error.message
                    : 'Failed to undo settlement.'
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
          refreshing={isLoading && feed !== null}
          onRefresh={() => void loadFeed()}
          tintColor={AppTheme.colors.brand}
        />
      }
    >
      <Stack.Screen
        options={{
          title: displayName,
          headerRight: () => (
            <Pressable onPress={openSettleUp} hitSlop={8}>
              <Text style={styles.headerSettleBtn}>Settle Up</Text>
            </Pressable>
          ),
        }}
      />

      {isLoading && feed === null ? (
        <SkeletonLoadingView showBannerCard rowCount={5} />
      ) : (
        <>
          {errorMessage ? (
            <ErrorBanner message={errorMessage} onRetry={() => void loadFeed()} />
          ) : null}

          <TintedCardSurface tint={netTint} style={styles.summaryCard}>
            <View style={styles.profileRow}>
              <UserAvatarBadge
                name={displayName}
                size={56}
                ringColor={netBalance === 0 ? AppTheme.colors.brand : netTint}
              />

              <View style={styles.profileText}>
                <View style={styles.nameRow}>
                  <Text style={styles.displayName}>{displayName}</Text>
                  {matchedFriend ? (
                    <Pressable
                      onPress={() =>
                        router.push({
                          pathname: '/edit-friend-alias',
                          params: { friendId: matchedFriend.friend_id },
                        })
                      }
                      hitSlop={8}
                      accessibilityLabel="Edit nickname and aliases"
                    >
                      <Ionicons
                        name="pencil"
                        size={15}
                        color={AppTheme.colors.brand}
                      />
                    </Pressable>
                  ) : null}
                </View>

                {displayName.toLowerCase() !== accountName.toLowerCase() ? (
                  <Text style={styles.accountName}>
                    Account name: {accountName}
                  </Text>
                ) : null}

                <Text style={[styles.summaryText, { color: netTint }]}>
                  {summaryText}
                </Text>

                {aliases.length > 0 ? (
                  <Text style={styles.aliasesText} numberOfLines={1}>
                    Aliases: {aliases.slice(0, 3).join(', ')}
                  </Text>
                ) : null}
              </View>
            </View>

            <BoloPressable onPress={openSettleUp} haptic="medium">
              <LinearGradient
                colors={AppTheme.gradients.brand}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.settleBtn}
              >
                <Ionicons name="cash-outline" size={18} color="#FFFFFF" />
                <Text style={styles.settleBtnText}>
                  {netBalance < 0 ? 'Settle Up Now' : 'Record Payment'}
                </Text>
              </LinearGradient>
            </BoloPressable>
          </TintedCardSurface>

          {!feed?.timeline?.length && !isLoading ? (
            <View style={styles.card}>
              <EmptyStateView
                icon="receipt"
                title="No shared history yet"
                subtitle={`Tap the Bolo mic button and say "Add 500 dinner split with ${accountName}" to start.`}
              />
            </View>
          ) : (
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionHeader}>Shared Activity</Text>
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
                        onPress={
                          isSettlement
                            ? undefined
                            : () =>
                                router.push({
                                  pathname: '/expense/[id]',
                                  params: {
                                    id: item.id,
                                    knownNamesJson: JSON.stringify({
                                      [friendId]: displayName,
                                    }),
                                  },
                                })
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
  headerSettleBtn: {
    fontSize: 15,
    fontWeight: '700',
    color: AppTheme.colors.brand,
  },
  summaryCard: {
    padding: 16,
    gap: 16,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  profileText: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  displayName: {
    fontSize: 20,
    fontWeight: '700',
    color: AppTheme.colors.textPrimary,
  },
  accountName: {
    fontSize: 12,
    color: AppTheme.colors.textSecondary,
  },
  summaryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  aliasesText: {
    fontSize: 11,
    color: AppTheme.colors.textTertiary,
  },
  settleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 13,
    shadowColor: AppTheme.colors.brand,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  settleBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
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
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: AppTheme.colors.border,
  },
});
