/**
 * TypeScript models matching FastAPI / Pydantic wire contracts (snake_case).
 * FastAPI serializes Python Decimal values as JSON strings (e.g. "500.00") or numbers,
 * so decimal fields are typed as DecimalValue and converted via parseAmount().
 */

export type DecimalValue = string | number;

// MARK: - Health & Balances

export interface HealthResponse {
  status: string;
  service: string;
  environment: string;
}

export interface UserBalance {
  user_id: string;
  user_name: string;
  nickname?: string | null;
  net_balance: DecimalValue;
}

export interface BalanceSummary {
  total_owed_to_you: DecimalValue;
  total_you_owe: DecimalValue;
  net_total: DecimalValue;
  balances: UserBalance[];
}

// MARK: - Friends & Activity Timelines

export interface FriendCreate {
  friend_email?: string | null;
  friend_phone?: string | null;
  friend_name?: string | null;
  nickname?: string | null;
  aliases: string[];
}

export interface FriendUpdate {
  nickname?: string | null;
  aliases?: string[] | null;
}

export interface FriendRead {
  id: string;
  user_id: string;
  friend_id: string;
  friend_name: string;
  friend_email: string;
  friend_phone?: string | null;
  nickname?: string | null;
  aliases: string[];
  created_at: string;
}

export interface ActivityTimelineItem {
  type: 'EXPENSE' | 'SETTLEMENT' | string;
  id: string;
  date: string;
  description: string;
  total_amount: DecimalValue;
  currency: string;
  payer_id: string;
  payer_name: string;
  payee_id?: string | null;
  payee_name?: string | null;
  group_id?: string | null;
  your_share?: DecimalValue | null;
  your_net_impact: DecimalValue;
}

export interface BilateralActivityFeed {
  friend_id: string;
  friend_name: string;
  nickname?: string | null;
  net_balance: DecimalValue;
  currency: string;
  summary_text: string;
  timeline: ActivityTimelineItem[];
}

// MARK: - Groups

export interface GroupCreate {
  name: string;
}

export interface GroupRead {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
}

export interface GroupMemberRead {
  user_id: string;
  name: string;
  nickname?: string | null;
  email: string;
  phone?: string | null;
  role: string;
  joined_at: string;
}

export interface GroupDetailRead {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
  members: GroupMemberRead[];
  total_spending: DecimalValue;
}

export interface GroupMemberAdd {
  identifier: string;
  name?: string | null;
  role: string;
}

export interface GroupActivityFeed {
  group_id: string;
  group_name: string;
  total_spending: DecimalValue;
  currency: string;
  timeline: ActivityTimelineItem[];
}

// MARK: - Shared & Self Expenses

export interface ExpenseSplitCreate {
  user_id: string;
  owed_amount: DecimalValue;
  split_type: string;
  split_value?: DecimalValue | null;
}

export interface ExpenseSplitRead {
  id: string;
  expense_id: string;
  user_id: string;
  owed_amount: DecimalValue;
  split_type: string;
  split_value?: DecimalValue | null;
  created_at: string;
}

export interface ExpenseCreate {
  description: string;
  amount: DecimalValue;
  currency: string;
  payer_id: string;
  group_id?: string | null;
  category?: string | null;
  expense_date?: string | null;
  splits: ExpenseSplitCreate[];
}

export interface ExpenseUpdate {
  description?: string | null;
  amount?: DecimalValue | null;
  category?: string | null;
  expense_date?: string | null;
}

export interface ExpenseRead {
  id: string;
  group_id?: string | null;
  description: string;
  amount: DecimalValue;
  currency: string;
  payer_id: string;
  payer_name?: string | null;
  category?: string | null;
  expense_date: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  splits: ExpenseSplitRead[];
}

export interface SelfExpenseCreate {
  description: string;
  amount: DecimalValue;
  currency: string;
  category?: string | null;
  expense_date?: string | null;
}

export interface SelfExpenseUpdate {
  description?: string | null;
  amount?: DecimalValue | null;
  category?: string | null;
  expense_date?: string | null;
}

export interface SelfExpenseRead {
  id: string;
  user_id: string;
  description: string;
  amount: DecimalValue;
  currency: string;
  category?: string | null;
  expense_date: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface SelfCategoryStat {
  category: string;
  total_amount: DecimalValue;
  count: number;
}

export interface SelfExpensesSummary {
  total_spending: DecimalValue;
  this_month_spending: DecimalValue;
  total_count: number;
  currency: string;
  categories: SelfCategoryStat[];
  expenses: SelfExpenseRead[];
}

// MARK: - Settlements

export type PaymentMethod =
  | 'UPI'
  | 'GPAY'
  | 'PHONEPE'
  | 'CASH'
  | 'NET_BANKING'
  | 'OTHER';

export const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: 'UPI', label: 'UPI' },
  { value: 'GPAY', label: 'Google Pay' },
  { value: 'PHONEPE', label: 'PhonePe' },
  { value: 'CASH', label: 'Cash' },
  { value: 'NET_BANKING', label: 'Net Banking' },
  { value: 'OTHER', label: 'Other' },
];

export interface SettlementCreate {
  payee_id: string;
  amount: DecimalValue;
  currency: string;
  group_id?: string | null;
  payment_method: PaymentMethod | string;
  transaction_reference?: string | null;
  notes?: string | null;
  settlement_date?: string | null;
}

export interface SettlementRead {
  id: string;
  payer_id: string;
  payer_name?: string | null;
  payee_id: string;
  payee_name?: string | null;
  amount: DecimalValue;
  currency: string;
  group_id?: string | null;
  payment_method: string;
  transaction_reference?: string | null;
  notes?: string | null;
  settlement_date: string;
  is_deleted: boolean;
  created_at: string;
}

// MARK: - Voice

export interface VoiceCommandRequest {
  text: string;
  client_timestamp_iso?: string | null;
  group_id?: string | null;
}

export interface VoiceIngestResponse {
  status: 'SUCCESS' | 'AMBIGUOUS' | 'ERROR' | string;
  action_type: 'CREATE' | 'MULTI_CREATE' | 'UPDATE' | 'DELETE' | 'SETTLE' | 'GET' | 'UNKNOWN' | string;
  count: number;
  expenses: ExpenseRead[];
  self_expenses: SelfExpenseRead[];
  settlement?: SettlementRead | null;
  balance_summary?: BalanceSummary | null;
  spoken_confirmation?: string | null;
  is_ambiguous: boolean;
  clarification_prompt?: string | null;
  error_code?: string | null;
}

// MARK: - Model Helpers

/** Resolves nickname if non-empty, otherwise falls back to account name. */
export function resolveDisplayName(name: string, nickname?: string | null): string {
  const trimmed = nickname?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : name;
}

/** True only when an expense is non-group and has no splits involving anyone other than payer. */
export function isSoloExpense(expense: ExpenseRead): boolean {
  return (
    !expense.group_id &&
    (expense.splits.length === 0 || expense.splits.every((s) => s.user_id === expense.payer_id))
  );
}
