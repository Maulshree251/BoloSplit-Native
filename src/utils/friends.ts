import type { BalanceSummary, FriendRead, UserBalance } from '../types/models';
import { resolveDisplayName } from '../types/models';
import { parseAmount } from './currency';

export type FriendBalanceFilter = 'all' | 'owedToYou' | 'youOwe' | 'settled';

export interface FriendRowItem {
  id: string;
  name: string;
  nickname: string | null;
  displayName: string;
  netBalance: number;
  aliases: string[];
}

/** Splits comma-separated input into deduplicated lowercase aliases. */
export function parseAliases(text: string): string[] {
  return normalizeAliases(text.split(','));
}

/** Trims, lowercases, and deduplicates aliases while preserving first-seen order. */
export function normalizeAliases(rawAliases: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of rawAliases) {
    const norm = raw.trim().toLowerCase();
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      result.push(norm);
    }
  }
  return result;
}

/**
 * Merges /balances and /friends into unified FriendRowItem rows sorted Splitwise-style:
 * non-zero balances first, then alphabetical by displayName.
 */
export function mergeFriendRows(
  summary: BalanceSummary | null,
  friends: FriendRead[]
): FriendRowItem[] {
  const balanceMap = new Map<string, UserBalance>();
  for (const bal of summary?.balances ?? []) {
    balanceMap.set(bal.user_id, bal);
  }

  const rowsById = new Map<string, FriendRowItem>();

  for (const friend of friends) {
    const matched = balanceMap.get(friend.friend_id);
    const nickname = friend.nickname ?? matched?.nickname ?? null;
    rowsById.set(friend.friend_id, {
      id: friend.friend_id,
      name: friend.friend_name,
      nickname,
      displayName: resolveDisplayName(friend.friend_name, nickname),
      netBalance: matched ? parseAmount(matched.net_balance) : 0,
      aliases: friend.aliases ?? [],
    });
  }

  // Include anyone with a balance entry even if not yet present in Friendship list.
  for (const bal of summary?.balances ?? []) {
    if (!rowsById.has(bal.user_id)) {
      const nickname = bal.nickname ?? null;
      rowsById.set(bal.user_id, {
        id: bal.user_id,
        name: bal.user_name,
        nickname,
        displayName: resolveDisplayName(bal.user_name, nickname),
        netBalance: parseAmount(bal.net_balance),
        aliases: [],
      });
    }
  }

  return Array.from(rowsById.values()).sort((lhs, rhs) => {
    const lhsZero = lhs.netBalance === 0;
    const rhsZero = rhs.netBalance === 0;
    if (lhsZero !== rhsZero) {
      return lhsZero ? 1 : -1;
    }
    return lhs.displayName.localeCompare(rhs.displayName, undefined, {
      sensitivity: 'base',
    });
  });
}

/** Filters FriendRowItem list by balance chip and search query (name, nickname, or aliases). */
export function filterFriendRows(
  rows: FriendRowItem[],
  filter: FriendBalanceFilter,
  query: string
): FriendRowItem[] {
  const cleanQuery = query.trim().toLowerCase();

  return rows.filter((row) => {
    const matchesFilter =
      filter === 'all'
        ? true
        : filter === 'owedToYou'
          ? row.netBalance > 0
          : filter === 'youOwe'
            ? row.netBalance < 0
            : row.netBalance === 0;

    if (!matchesFilter) return false;
    if (!cleanQuery) return true;

    return (
      row.name.toLowerCase().includes(cleanQuery) ||
      (row.nickname?.toLowerCase().includes(cleanQuery) ?? false) ||
      row.aliases.some((alias) => alias.toLowerCase().includes(cleanQuery))
    );
  });
}

/** Checks if nickname/aliases collide with another friend (matching backend 409 check). */
export function findConflictingFriend(
  friends: FriendRead[],
  nickname: string | null | undefined,
  aliases: string[],
  excludingFriendId?: string
): { friend: FriendRead; label: string } | null {
  const candidateLabels = new Set(normalizeAliases(aliases));
  const cleanNick = nickname?.trim().toLowerCase();
  if (cleanNick) {
    candidateLabels.add(cleanNick);
  }
  if (candidateLabels.size === 0) return null;

  for (const other of friends) {
    if (other.friend_id === excludingFriendId) continue;

    const otherLabels = new Set(normalizeAliases(other.aliases ?? []));
    const otherNick = other.nickname?.trim().toLowerCase();
    if (otherNick) {
      otherLabels.add(otherNick);
    }

    const overlap = Array.from(candidateLabels)
      .filter((label) => otherLabels.has(label))
      .sort();
    if (overlap.length > 0) {
      return { friend: other, label: overlap[0] };
    }
  }

  return null;
}
