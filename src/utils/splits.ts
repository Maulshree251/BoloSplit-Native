import type { DecimalValue, ExpenseSplitCreate } from '../types/models';
import { paiseToDecimalString, toPaise } from './currency';

/**
 * Distributes an expense equally among participants using exact integer paise math
 * so sum(owed_amount) matches total amount to the penny (matching backend ledger_service.py).
 */
export function calculateEqualSplits(
  amount: DecimalValue,
  participantIds: string[],
  payerId: string
): ExpenseSplitCreate[] {
  if (participantIds.length === 0) {
    throw new Error('At least one participant is required to split an expense.');
  }

  const totalPaise = toPaise(amount);
  const count = participantIds.length;
  const baseShare = Math.floor(totalPaise / count);
  let remainder = totalPaise % count;

  // Deterministic ordering gives any 1-paisa remainder to payer first, then lexicographical ID.
  const ordered = [...participantIds].sort((lhs, rhs) => {
    if (lhs === payerId && rhs !== payerId) return -1;
    if (rhs === payerId && lhs !== payerId) return 1;
    return lhs.localeCompare(rhs);
  });

  return ordered.map((userId) => {
    const extra = remainder > 0 ? 1 : 0;
    if (remainder > 0) remainder -= 1;
    return {
      user_id: userId,
      owed_amount: paiseToDecimalString(baseShare + extra),
      split_type: 'EQUAL',
      split_value: null,
    };
  });
}

/** Computes remaining unallocated paise when entering manual exact splits. */
export function getExactSplitRemainingPaise(
  totalAmount: DecimalValue | null | undefined,
  exactAmountsByUserId: Record<string, string>
): number {
  const totalPaise = toPaise(totalAmount);
  let allocatedPaise = 0;
  for (const raw of Object.values(exactAmountsByUserId)) {
    const paise = toPaise(raw);
    if (paise > 0) {
      allocatedPaise += paise;
    }
  }
  return totalPaise - allocatedPaise;
}
