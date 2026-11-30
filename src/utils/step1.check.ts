import { getAvatarColor, getBalanceColor, getCategoryVisual } from '../theme/appTheme';
import { isSoloExpense, resolveDisplayName, type ExpenseRead } from '../types/models';
import { formatINR, parseAmount, paiseToDecimalString, toPaise } from './currency';
import { formatDateOnly, getActivitySectionLabel, parseISODate, toLocalISOString } from './date';
import { calculateEqualSplits, getExactSplitRemainingPaise } from './splits';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

export function runStep1Checks(): void {
  // 1. Decimal / currency parsing & formatting
  assert(parseAmount('500.00') === 500, 'parseAmount string');
  assert(parseAmount(1275.5) === 1275.5, 'parseAmount number');
  assert(parseAmount(null) === 0, 'parseAmount null');
  assert(toPaise('19.99') === 1999, 'toPaise precision');
  assert(paiseToDecimalString(1999) === '19.99', 'paiseToDecimalString');
  assert(formatINR('1275.00').includes('1,275.00'), `formatINR unexpected: ${formatINR('1275.00')}`);

  // 2. Equal split paise invariant (₹100 / 3 -> 33.34 + 33.33 + 33.33 = 100.00)
  const splits = calculateEqualSplits('100.00', ['u2', 'u1', 'u3'], 'u1');
  assert(splits.length === 3, 'equal splits length');
  const splitSumPaise = splits.reduce((acc, s) => acc + toPaise(s.owed_amount), 0);
  assert(splitSumPaise === 10000, `split sum mismatch: ${splitSumPaise}`);
  const payerSplit = splits.find((s) => s.user_id === 'u1');
  assert(payerSplit?.owed_amount === '33.34', `payer gets remainder paisa: ${payerSplit?.owed_amount}`);

  // 3. Exact split remaining calculation
  const rem = getExactSplitRemainingPaise('500.00', { u1: '200', u2: '299.50' });
  assert(rem === 50, `exact remaining paise expected 50, got ${rem}`);

  // 4. Python microsecond & naive ISO date parsing
  const dMicro = parseISODate('2026-11-17T11:20:00.123456+00:00');
  assert(!Number.isNaN(dMicro.getTime()), 'microsecond ISO date parsed');
  const dNaive = parseISODate('2026-11-24T00:00:00');
  assert(!Number.isNaN(dNaive.getTime()), 'naive ISO date parsed');
  assert(formatDateOnly(dMicro).length > 0, 'formatDateOnly non-empty');
  assert(/[+-]\d{2}:\d{2}$/.test(toLocalISOString(new Date())), 'toLocalISOString has offset');

  const now = new Date(2026, 10, 30, 14, 0, 0);
  assert(getActivitySectionLabel(new Date(2026, 10, 30, 9, 0, 0), now) === 'Today', 'Today bucket');
  assert(getActivitySectionLabel(new Date(2026, 10, 29, 20, 0, 0), now) === 'Yesterday', 'Yesterday bucket');
  assert(getActivitySectionLabel(new Date(2026, 10, 25, 12, 0, 0), now) === 'This Week', 'This Week bucket');
  assert(getActivitySectionLabel(new Date(2026, 10, 1, 12, 0, 0), now) === 'Earlier', 'Earlier bucket');

  // 5. Theme & model helpers
  assert(getBalanceColor(100) !== getBalanceColor(-100), 'balance colors distinct');
  assert(getCategoryVisual('petrol').icon === 'flame', 'petrol maps to fuel icon');
  assert(getCategoryVisual(null).icon === 'cash', 'null category fallback');
  assert(getAvatarColor('Rishabh') === getAvatarColor('Rishabh'), 'avatar color deterministic');
  assert(resolveDisplayName('Rishabh Patel', 'Rishabh') === 'Rishabh', 'nickname precedence');
  assert(resolveDisplayName('Rishabh Patel', '   ') === 'Rishabh Patel', 'blank nickname fallback');

  const soloExp: ExpenseRead = {
    id: 'e1',
    group_id: null,
    description: 'Chai',
    amount: '20.00',
    currency: 'INR',
    payer_id: 'u1',
    payer_name: 'Me',
    category: 'food',
    expense_date: '2026-11-30T10:00:00Z',
    is_deleted: false,
    created_at: '2026-11-30T10:00:00Z',
    updated_at: '2026-11-30T10:00:00Z',
    splits: [
      {
        id: 's1',
        expense_id: 'e1',
        user_id: 'u1',
        owed_amount: '20.00',
        split_type: 'EQUAL',
        created_at: '2026-11-30T10:00:00Z',
      },
    ],
  };
  assert(isSoloExpense(soloExp) === true, 'solo expense check');
}
