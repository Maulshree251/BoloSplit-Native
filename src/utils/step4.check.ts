import type { BalanceSummary, FriendRead } from '../types/models';
import {
  filterFriendRows,
  findConflictingFriend,
  mergeFriendRows,
  normalizeAliases,
  parseAliases,
} from './friends';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

export function runStep4Checks(): void {
  // 1. Alias parsing & normalization
  assert(
    JSON.stringify(parseAliases(' Office Bro , bro, OFFICE BRO , ')) ===
      JSON.stringify(['office bro', 'bro']),
    'parseAliases normalizes and deduplicates'
  );
  assert(
    JSON.stringify(normalizeAliases(['  Flatmate ', 'flatmate', ''])) ===
      JSON.stringify(['flatmate']),
    'normalizeAliases deduplicates case-insensitively'
  );

  // 2. Merge & sort (non-zero balances first, then alphabetical by displayName)
  const friends: FriendRead[] = [
    {
      id: 'ship-1',
      user_id: 'me',
      friend_id: 'f-zeta',
      friend_name: 'Zeta',
      friend_email: 'zeta@test.com',
      nickname: null,
      aliases: ['z'],
      created_at: '2026-11-20T00:00:00Z',
    },
    {
      id: 'ship-2',
      user_id: 'me',
      friend_id: 'f-rishabh',
      friend_name: 'Rishabh Patel',
      friend_email: 'rishabh@test.com',
      nickname: 'Rishabh',
      aliases: ['rishabh office'],
      created_at: '2026-11-20T00:00:00Z',
    },
    {
      id: 'ship-3',
      user_id: 'me',
      friend_id: 'f-aman',
      friend_name: 'Aman',
      friend_email: 'aman@test.com',
      nickname: null,
      aliases: [],
      created_at: '2026-11-20T00:00:00Z',
    },
  ];

  const summary: BalanceSummary = {
    total_owed_to_you: '1275.00',
    total_you_owe: '50.00',
    net_total: '1225.00',
    balances: [
      {
        user_id: 'f-rishabh',
        user_name: 'Rishabh Patel',
        nickname: 'Rishabh',
        net_balance: '1275.00',
      },
      {
        user_id: 'f-group-only',
        user_name: 'Karan',
        nickname: null,
        net_balance: '-50.00',
      },
    ],
  };

  const merged = mergeFriendRows(summary, friends);
  assert(merged.length === 4, `expected 4 merged rows, got ${merged.length}`);
  assert(merged[0].displayName === 'Karan', 'non-zero Karan sorted before Rishabh');
  assert(merged[1].displayName === 'Rishabh', 'non-zero Rishabh second');
  assert(merged[2].displayName === 'Aman', 'settled Aman before Zeta');
  assert(merged[3].displayName === 'Zeta', 'settled Zeta last');

  // 3. Filtering & search
  assert(filterFriendRows(merged, 'owedToYou', '').length === 1, 'owedToYou filter');
  assert(filterFriendRows(merged, 'youOwe', '').length === 1, 'youOwe filter');
  assert(filterFriendRows(merged, 'settled', '').length === 2, 'settled filter');
  assert(
    filterFriendRows(merged, 'all', 'office')[0]?.id === 'f-rishabh',
    'search matches alias'
  );

  // 4. Conflict detection
  const conflict = findConflictingFriend(friends, 'Rishabh Office', [], 'f-aman');
  assert(conflict?.friend.friend_id === 'f-rishabh', 'detects alias collision');
  const selfEdit = findConflictingFriend(friends, 'Rishabh', ['rishabh office'], 'f-rishabh');
  assert(selfEdit === null, 'excludes self when editing own aliases');
}
