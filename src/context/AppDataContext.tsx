import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { ledgerService } from '@/services/appServices';
import type {
  BalanceSummary,
  ExpenseRead,
  FriendRead,
  GroupRead,
  SelfExpensesSummary,
  SettlementRead,
} from '@/types/models';
import { useAuth } from './AuthContext';

export interface VoiceModalContextTarget {
  groupId?: string | null;
  groupName?: string | null;
}

interface AppDataContextValue {
  balanceSummary: BalanceSummary | null;
  friends: FriendRead[];
  groups: GroupRead[];
  selfSummary: SelfExpensesSummary | null;
  expenses: ExpenseRead[];
  settlements: SettlementRead[];
  isRefreshingAll: boolean;
  feedError: string | null;
  voiceModalTarget: VoiceModalContextTarget | null;
  pendingVoiceDeepLink: boolean;
  refreshAllFeeds: () => Promise<void>;
  clearAllFeeds: () => void;
  openVoiceOverlay: (target?: VoiceModalContextTarget) => void;
  closeVoiceOverlay: () => void;
  queueVoiceDeepLink: () => void;
  consumePendingVoiceDeepLink: () => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

/**
 * Central state & feed coordinator matching iOS AppEnvironment.
 * Scopes cached feeds to the active user UID so sign-out or account switches
 * immediately expose a clean slate without effect-driven state resets.
 */
export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated } = useAuth();

  const [feedOwnerUid, setFeedOwnerUid] = useState<string | null>(null);
  const [balanceSummary, setBalanceSummary] = useState<BalanceSummary | null>(null);
  const [friends, setFriends] = useState<FriendRead[]>([]);
  const [groups, setGroups] = useState<GroupRead[]>([]);
  const [selfSummary, setSelfSummary] = useState<SelfExpensesSummary | null>(null);
  const [expenses, setExpenses] = useState<ExpenseRead[]>([]);
  const [settlements, setSettlements] = useState<SettlementRead[]>([]);
  const [isRefreshingAll, setIsRefreshingAll] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);

  const [voiceModalTarget, setVoiceModalTarget] = useState<VoiceModalContextTarget | null>(null);
  const [pendingVoiceDeepLink, setPendingVoiceDeepLink] = useState(false);

  const clearAllFeeds = useCallback(() => {
    setFeedOwnerUid(null);
    setBalanceSummary(null);
    setFriends([]);
    setGroups([]);
    setSelfSummary(null);
    setExpenses([]);
    setSettlements([]);
    setFeedError(null);
    setVoiceModalTarget(null);
  }, []);

  const refreshAllFeeds = useCallback(async () => {
    if (!user) return;
    const activeUid = user.uid;
    setIsRefreshingAll(true);
    setFeedError(null);
    try {
      const [bal, fr, grps, selfRes, exps, stl] = await Promise.all([
        ledgerService.fetchBalances(),
        ledgerService.fetchFriends(),
        ledgerService.fetchGroups(),
        ledgerService.fetchSelfExpenses({ limit: 50, offset: 0 }),
        ledgerService.fetchExpenses({ limit: 50, offset: 0 }),
        ledgerService.fetchSettlements({ limit: 50, offset: 0 }),
      ]);
      setFeedOwnerUid(activeUid);
      setBalanceSummary(bal);
      setFriends(fr);
      setGroups(grps);
      setSelfSummary(selfRes);
      setExpenses(exps);
      setSettlements(stl);
    } catch (error) {
      setFeedError(error instanceof Error ? error.message : 'Failed to refresh feeds.');
    } finally {
      setIsRefreshingAll(false);
    }
  }, [user]);

  const openVoiceOverlay = useCallback((target: VoiceModalContextTarget = {}) => {
    setVoiceModalTarget(target);
  }, []);

  const closeVoiceOverlay = useCallback(() => {
    setVoiceModalTarget(null);
  }, []);

  const queueVoiceDeepLink = useCallback(() => {
    if (isAuthenticated) {
      setPendingVoiceDeepLink(false);
      setVoiceModalTarget({});
    } else {
      setPendingVoiceDeepLink(true);
    }
  }, [isAuthenticated]);

  const consumePendingVoiceDeepLink = useCallback(() => {
    if (pendingVoiceDeepLink && isAuthenticated) {
      setPendingVoiceDeepLink(false);
      setVoiceModalTarget({});
    }
  }, [pendingVoiceDeepLink, isAuthenticated]);

  const hasMatchingOwner = Boolean(user && feedOwnerUid === user.uid);

  const value = useMemo<AppDataContextValue>(
    () => ({
      balanceSummary: hasMatchingOwner ? balanceSummary : null,
      friends: hasMatchingOwner ? friends : [],
      groups: hasMatchingOwner ? groups : [],
      selfSummary: hasMatchingOwner ? selfSummary : null,
      expenses: hasMatchingOwner ? expenses : [],
      settlements: hasMatchingOwner ? settlements : [],
      isRefreshingAll,
      feedError: isAuthenticated ? feedError : null,
      voiceModalTarget: isAuthenticated ? voiceModalTarget : null,
      pendingVoiceDeepLink,
      refreshAllFeeds,
      clearAllFeeds,
      openVoiceOverlay,
      closeVoiceOverlay,
      queueVoiceDeepLink,
      consumePendingVoiceDeepLink,
    }),
    [
      hasMatchingOwner,
      balanceSummary,
      friends,
      groups,
      selfSummary,
      expenses,
      settlements,
      isRefreshingAll,
      isAuthenticated,
      feedError,
      voiceModalTarget,
      pendingVoiceDeepLink,
      refreshAllFeeds,
      clearAllFeeds,
      openVoiceOverlay,
      closeVoiceOverlay,
      queueVoiceDeepLink,
      consumePendingVoiceDeepLink,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) {
    throw new Error('useAppData must be used inside <AppDataProvider>');
  }
  return ctx;
}
