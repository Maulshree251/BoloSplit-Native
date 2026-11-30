import type {
  BalanceSummary,
  BilateralActivityFeed,
  ExpenseCreate,
  ExpenseRead,
  ExpenseUpdate,
  FriendCreate,
  FriendRead,
  FriendUpdate,
  GroupActivityFeed,
  GroupDetailRead,
  GroupMemberRead,
  GroupRead,
  HealthResponse,
  SelfExpenseCreate,
  SelfExpenseRead,
  SelfExpensesSummary,
  SelfExpenseUpdate,
  SettlementCreate,
  SettlementRead,
} from '../types/models';
import type { APIClient } from './apiClient';

/**
 * Typed REST service for Health, Balances, Friends, Groups, Expenses, and Settlements.
 */
export class LedgerService {
  private readonly apiClient: APIClient;

  constructor(apiClient: APIClient) {
    this.apiClient = apiClient;
  }

  fetchHealth(): Promise<HealthResponse> {
    return this.apiClient.request<HealthResponse>('/health', { requiresAuth: false });
  }

  fetchBalances(groupId?: string | null): Promise<BalanceSummary> {
    return this.apiClient.request<BalanceSummary>('/balances', {
      query: groupId ? { group_id: groupId } : undefined,
    });
  }

  // MARK: - Friends

  fetchFriends(): Promise<FriendRead[]> {
    return this.apiClient.request<FriendRead[]>('/friends');
  }

  createFriend(payload: FriendCreate): Promise<FriendRead> {
    return this.apiClient.request<FriendRead>('/friends', {
      method: 'POST',
      body: payload,
    });
  }

  updateFriendAliases(friendId: string, payload: FriendUpdate): Promise<FriendRead> {
    return this.apiClient.request<FriendRead>(`/friends/${friendId}`, {
      method: 'PATCH',
      body: payload,
    });
  }

  fetchBilateralFeed(
    friendId: string,
    limit = 50,
    offset = 0
  ): Promise<BilateralActivityFeed> {
    return this.apiClient.request<BilateralActivityFeed>(`/friends/${friendId}/expenses`, {
      query: { limit, offset },
    });
  }

  // MARK: - Groups

  fetchGroups(): Promise<GroupRead[]> {
    return this.apiClient.request<GroupRead[]>('/groups');
  }

  createGroup(name: string): Promise<GroupRead> {
    return this.apiClient.request<GroupRead>('/groups', {
      method: 'POST',
      body: { name },
    });
  }

  joinGroup(inviteCode: string): Promise<GroupRead> {
    const cleanCode = encodeURIComponent(inviteCode.trim().toUpperCase());
    return this.apiClient.request<GroupRead>(`/groups/join/${cleanCode}`, {
      method: 'POST',
    });
  }

  fetchGroupDetail(groupId: string): Promise<GroupDetailRead> {
    return this.apiClient.request<GroupDetailRead>(`/groups/${groupId}`);
  }

  addGroupMember(
    groupId: string,
    identifier: string,
    name?: string | null,
    role = 'member'
  ): Promise<GroupMemberRead> {
    return this.apiClient.request<GroupMemberRead>(`/groups/${groupId}/members`, {
      method: 'POST',
      body: { identifier, name: name ?? null, role },
    });
  }

  fetchGroupFeed(groupId: string, limit = 50, offset = 0): Promise<GroupActivityFeed> {
    return this.apiClient.request<GroupActivityFeed>(`/groups/${groupId}/expenses`, {
      query: { limit, offset },
    });
  }

  // MARK: - Shared Expenses

  fetchExpenses(params?: {
    groupId?: string | null;
    scope?: string | null;
    limit?: number;
    offset?: number;
  }): Promise<ExpenseRead[]> {
    return this.apiClient.request<ExpenseRead[]>('/expenses', {
      query: {
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
        group_id: params?.groupId ?? undefined,
        scope: params?.scope ?? undefined,
      },
    });
  }

  fetchExpenseDetail(id: string): Promise<ExpenseRead> {
    return this.apiClient.request<ExpenseRead>(`/expenses/${id}`);
  }

  createExpense(payload: ExpenseCreate): Promise<ExpenseRead> {
    return this.apiClient.request<ExpenseRead>('/expenses', {
      method: 'POST',
      body: payload,
    });
  }

  updateExpense(id: string, payload: ExpenseUpdate): Promise<ExpenseRead> {
    return this.apiClient.request<ExpenseRead>(`/expenses/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  }

  deleteExpense(id: string): Promise<void> {
    return this.apiClient.requestVoid(`/expenses/${id}`, { method: 'DELETE' });
  }

  // MARK: - Self (Personal) Expenses

  fetchSelfExpenses(params?: {
    limit?: number;
    offset?: number;
    category?: string | null;
    month?: number | null;
    year?: number | null;
  }): Promise<SelfExpensesSummary> {
    return this.apiClient.request<SelfExpensesSummary>('/expenses/self', {
      query: {
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
        category: params?.category ?? undefined,
        month: params?.month ?? undefined,
        year: params?.year ?? undefined,
      },
    });
  }

  createSelfExpense(payload: SelfExpenseCreate): Promise<SelfExpenseRead> {
    return this.apiClient.request<SelfExpenseRead>('/expenses/self', {
      method: 'POST',
      body: payload,
    });
  }

  updateSelfExpense(id: string, payload: SelfExpenseUpdate): Promise<SelfExpenseRead> {
    return this.apiClient.request<SelfExpenseRead>(`/expenses/self/${id}`, {
      method: 'PATCH',
      body: payload,
    });
  }

  deleteSelfExpense(id: string): Promise<void> {
    return this.apiClient.requestVoid(`/expenses/self/${id}`, { method: 'DELETE' });
  }

  // MARK: - Settlements

  fetchSettlements(params?: {
    friendId?: string | null;
    groupId?: string | null;
    limit?: number;
    offset?: number;
  }): Promise<SettlementRead[]> {
    return this.apiClient.request<SettlementRead[]>('/settlements', {
      query: {
        limit: params?.limit ?? 50,
        offset: params?.offset ?? 0,
        friend_id: params?.friendId ?? undefined,
        group_id: params?.groupId ?? undefined,
      },
    });
  }

  createSettlement(payload: SettlementCreate): Promise<SettlementRead> {
    return this.apiClient.request<SettlementRead>('/settlements', {
      method: 'POST',
      body: payload,
    });
  }

  deleteSettlement(id: string): Promise<void> {
    return this.apiClient.requestVoid(`/settlements/${id}`, { method: 'DELETE' });
  }
}
