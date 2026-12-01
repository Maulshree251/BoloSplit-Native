import { formatCategoryLabel } from '../theme/appTheme';
import {
  isSoloExpense,
  resolveDisplayName,
  type ExpenseRead,
  type FriendRead,
  type SettlementRead,
} from '../types/models';
import { formatINR, parseAmount } from './currency';
import {
  getActivitySectionLabel,
  parseISODate,
  type ActivitySectionTitle,
} from './date';

export type ActivityFilter = 'all' | 'expenses' | 'settlements';

export type ActivityFeedEntry =
  | {
      id: string;
      kind: 'expense';
      date: string;
      title: string;
      subtitle: string;
      amount: number;
      category: string | null;
      expense: ExpenseRead;
    }
  | {
      id: string;
      kind: 'settlement';
      date: string;
      title: string;
      subtitle: string;
      amount: number;
      category: null;
      settlement: SettlementRead;
    };

export interface ActivityDateSection {
  title: ActivitySectionTitle;
  entries: ActivityFeedEntry[];
}

const SECTION_ORDER: readonly ActivitySectionTitle[] = [
  'Today',
  'Yesterday',
  'This Week',
  'Earlier',
];

/**
 * Merges shared expenses and settlements into a chronological Activity feed,
 * matching iOS ActivityTabViewModel (including single-friend vs solo labeling).
 */
export function buildActivityEntries(
  expenses: ExpenseRead[],
  settlements: SettlementRead[],
  friends: FriendRead[]
): ActivityFeedEntry[] {
  const friendNames = new Map<string, string>();
  for (const friend of friends) {
    friendNames.set(
      friend.friend_id,
      resolveDisplayName(friend.friend_name, friend.nickname)
    );
  }

  const expenseEntries: ActivityFeedEntry[] = expenses.map((exp) => {
    let subtitle: string;
    if (isSoloExpense(exp)) {
      subtitle = `Self (Personal) • ${formatCategoryLabel(exp.category)}`;
    } else if (!exp.group_id && exp.splits.length === 1) {
      const targetName = friendNames.get(exp.splits[0].user_id);
      subtitle = targetName
        ? `${exp.payer_name ?? 'Someone'} paid ${formatINR(exp.amount)} • For ${targetName}`
        : `${exp.payer_name ?? 'Someone'} paid ${formatINR(exp.amount)}`;
    } else {
      subtitle = `${exp.payer_name ?? 'Someone'} paid ${formatINR(exp.amount)}`;
    }

    return {
      id: exp.id,
      kind: 'expense',
      date: exp.expense_date,
      title: exp.description,
      subtitle,
      amount: parseAmount(exp.amount),
      category: exp.category ?? null,
      expense: exp,
    };
  });

  const settlementEntries: ActivityFeedEntry[] = settlements.map((stl) => {
    const payer = stl.payer_name ?? 'Someone';
    const payee = stl.payee_name ?? 'friend';
    return {
      id: stl.id,
      kind: 'settlement',
      date: stl.settlement_date,
      title: `${payer} paid ${payee}`,
      subtitle: `Settled via ${stl.payment_method}`,
      amount: parseAmount(stl.amount),
      category: null,
      settlement: stl,
    };
  });

  return [...expenseEntries, ...settlementEntries].sort(
    (a, b) => parseISODate(b.date).getTime() - parseISODate(a.date).getTime()
  );
}

/** Filters Activity entries by type pill and search query. */
export function filterActivityEntries(
  entries: ActivityFeedEntry[],
  filter: ActivityFilter,
  query: string
): ActivityFeedEntry[] {
  const cleanQuery = query.trim().toLowerCase();

  return entries.filter((entry) => {
    const matchesFilter =
      filter === 'all'
        ? true
        : filter === 'expenses'
          ? entry.kind === 'expense'
          : entry.kind === 'settlement';

    if (!matchesFilter) return false;
    if (!cleanQuery) return true;

    return (
      entry.title.toLowerCase().includes(cleanQuery) ||
      entry.subtitle.toLowerCase().includes(cleanQuery) ||
      (entry.category?.toLowerCase().includes(cleanQuery) ?? false)
    );
  });
}

/** Groups sorted entries into Today / Yesterday / This Week / Earlier sections. */
export function groupActivityByDate(
  entries: ActivityFeedEntry[],
  now: Date = new Date()
): ActivityDateSection[] {
  const buckets: Record<ActivitySectionTitle, ActivityFeedEntry[]> = {
    Today: [],
    Yesterday: [],
    'This Week': [],
    Earlier: [],
  };

  for (const entry of entries) {
    const label = getActivitySectionLabel(entry.date, now);
    buckets[label].push(entry);
  }

  return SECTION_ORDER.filter((title) => buckets[title].length > 0).map(
    (title) => ({
      title,
      entries: buckets[title],
    })
  );
}
