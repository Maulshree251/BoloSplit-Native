import type { DecimalValue } from '../types/models';

const INR_FORMATTER =
  typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function'
    ? new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : null;

/** Safely converts a FastAPI Decimal string or number into a JS number (0 on invalid input). */
export function parseAmount(value: DecimalValue | null | undefined): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return 0;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

/** Converts a DecimalValue into exact integer paise to avoid floating-point drift. */
export function toPaise(value: DecimalValue | null | undefined): number {
  return Math.round(parseAmount(value) * 100);
}

/** Converts integer paise back to rupees with 2-decimal precision. */
export function fromPaise(paise: number): number {
  return paise / 100;
}

/** Formats integer paise as a fixed 2-decimal string (e.g. "500.00") for FastAPI payloads. */
export function paiseToDecimalString(paise: number): string {
  return (paise / 100).toFixed(2);
}

/** Formats a numeric or string amount in Indian Rupees (e.g. "₹1,275.00"). */
export function formatINR(value: DecimalValue | null | undefined): string {
  const amount = parseAmount(value);
  if (INR_FORMATTER) {
    return INR_FORMATTER.format(amount);
  }
  return `₹${amount.toFixed(2)}`;
}
