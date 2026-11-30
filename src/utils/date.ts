/**
 * Date parsing and formatting helpers compatible with FastAPI / Pydantic ISO timestamps.
 */

export type ActivitySectionTitle = 'Today' | 'Yesterday' | 'This Week' | 'Earlier';

/**
 * Parses Python microsecond ISO8601 strings (e.g. "2026-11-17T11:20:00.123456+00:00")
 * as well as naive timestamps lacking a trailing timezone offset.
 */
export function parseISODate(raw: string): Date {
  const trimmed = raw.trim();
  if (!trimmed) return new Date(NaN);

  // JS Date reliably parses up to milliseconds; trim 6-digit fractional seconds to 3 digits.
  const normalizedFrac = trimmed.replace(/(\.\d{3})\d+/, '$1');
  const hasOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(normalizedFrac);
  const isoCandidate = hasOffset ? normalizedFrac : `${normalizedFrac}Z`;

  const parsed = new Date(isoCandidate);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed;
  }
  return new Date(trimmed);
}

/** Formats a date in abbreviated date-only form (e.g. "24 Nov 2026"). */
export function formatDateOnly(input: string | Date): string {
  const date = typeof input === 'string' ? parseISODate(input) : input;
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Formats local time with explicit timezone offset for backend `client_timestamp_iso`. */
export function toLocalISOString(date: Date = new Date()): string {
  const pad = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0');
  const offsetMin = -date.getTimezoneOffset();
  const sign = offsetMin >= 0 ? '+' : '-';
  const offsetHours = pad(Math.floor(Math.abs(offsetMin) / 60));
  const offsetMins = pad(Math.abs(offsetMin) % 60);

  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${offsetHours}:${offsetMins}`
  );
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Groups timestamps into Splitwise-style Activity buckets matching ActivityTabView.swift. */
export function getActivitySectionLabel(
  input: string | Date,
  now: Date = new Date()
): ActivitySectionTitle {
  const date = typeof input === 'string' ? parseISODate(input) : input;
  if (Number.isNaN(date.getTime())) return 'Earlier';

  if (isSameCalendarDay(date, now)) {
    return 'Today';
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameCalendarDay(date, yesterday)) {
    return 'Yesterday';
  }

  const weekAgo = new Date(now);
  weekAgo.setDate(now.getDate() - 7);
  if (date.getTime() >= weekAgo.getTime()) {
    return 'This Week';
  }

  return 'Earlier';
}
