import type { ExpenseRead, FriendRead, SettlementRead } from '../types/models';
import {
  buildActivityEntries,
  filterActivityEntries,
  groupActivityByDate,
} from './activity';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

export function runStep6Checks(): void {
  const friends: FriendRead[] = [
    {
      id: 'ship-1',
      user_id: 'me',
      friend_id: 'f-rishabh',
      friend_name: 'Rishabh Patel',
      friend_email: 'rishabh@test.com',
      nickname: 'Rishabh',
      aliases: [],
      created_at: '2026-11-20T00:00:00Z',
    },
  ];

  const expenses: ExpenseRead[] = [
    {
      id: 'e-single-friend',
      group_id: null,
      description: 'Coffee',
      amount: '300.00',
      currency: 'INR',
      payer_id: 'me',
      payer_name: 'Ansh',
      category: 'food',
      expense_date: '2026-12-01T10:00:00Z',
      is_deleted: false,
      created_at: '2026-12-01T10:00:00Z',
      updated_at: '2026-12-01T10:00:00Z',
      splits: [
        {
          id: 's1',
          expense_id: 'e-single-friend',
          user_id: 'f-rishabh',
          owed_amount: '300.00',
          split_type: 'EQUAL',
          created_at: '2026-12-01T10:00:00Z',
        },
      ],
    },
    {
      id: 'e-solo',
      group_id: null,
      description: 'Solo Tea',
      amount: '20.00',
      currency: 'INR',
      payer_id: 'me',
      payer_name: 'Ansh',
      category: 'food',
      expense_date: '2026-11-30T10:00:00Z',
      is_deleted: false,
      created_at: '2026-11-30T10:00:00Z',
      updated_at: '2026-11-30T10:00:00Z',
      splits: [
        {
          id: 's2',
          expense_id: 'e-solo',
          user_id: 'me',
          owed_amount: '20.00',
          split_type: 'EQUAL',
          created_at: '2026-11-30T10:00:00Z',
        },
      ],
    },
  ];

  const settlements: SettlementRead[] = [
    {
      id: 'stl-1',
      payer_id: 'me',
      payer_name: 'Ansh',
      payee_id: 'f-rishabh',
      payee_name: 'Rishabh',
      amount: '200.00',
      currency: 'INR',
      payment_method: 'UPI',
      settlement_date: '2026-11-28T10:00:00Z',
      is_deleted: false,
      created_at: '2026-11-28T10:00:00Z',
    },
  ];

  const entries = buildActivityEntries(expenses, settlements, friends);
  assert(entries.length === 3, `expected 3 entries, got ${entries.length}`);
  assert(
    entries[0].subtitle.includes('For Rishabh'),
    `single-friend expense should label friend: ${entries[0].subtitle}`
  );
  assert(
    entries[1].subtitle.startsWith('Self (Personal)'),
    `solo expense should label Self: ${entries[1].subtitle}`
  );
  assert(entries[2].kind === 'settlement', 'oldest item sorted last');

  assert(filterActivityEntries(entries, 'expenses', '').length === 2, 'expenses filter');
  assert(filterActivityEntries(entries, 'settlements', '').length === 1, 'settlements filter');
  assert(filterActivityEntries(entries, 'all', 'UPI').length === 1, 'search matches subtitle');

  const now = new Date('2026-12-01T15:00:00Z');
  const sections = groupActivityByDate(entries, now);
  assert(sections.length === 3, `expected 3 date sections, got ${sections.length}`);
  assert(sections[0].title === 'Today', 'first section Today');
  assert(sections[1].title === 'Yesterday', 'second section Yesterday');
  assert(sections[2].title === 'This Week', 'third section This Week');
}
