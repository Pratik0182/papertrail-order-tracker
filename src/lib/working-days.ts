/**
 * Timezone-safe working-day calendar arithmetic.
 * All dates are represented as ISO calendar strings ("YYYY-MM-DD") and computed
 * strictly in UTC so local server timezones (e.g., IST) never shift dates.
 */

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function parseIsoDate(dateStr: string): Date {
  const match = ISO_DATE_RE.exec(dateStr);
  if (!match) {
    throw new Error(`Invalid ISO date string: "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`Invalid calendar date: "${dateStr}".`);
  }
  return date;
}

export function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isIsoDateString(value: string): boolean {
  try {
    parseIsoDate(value);
    return true;
  } catch {
    return false;
  }
}

export function isWorkingDay(dateStr: string): boolean {
  const day = parseIsoDate(dateStr).getUTCDay();
  return day !== 0 && day !== 6;
}

export function isWeekendDate(dateStr: string): boolean {
  return !isWorkingDay(dateStr);
}

/**
 * Adds `workingDays` (Monday–Friday, ignoring public holidays) strictly after
 * `startDateStr`. Day 1 is the first working day after `startDateStr`, even if
 * `startDateStr` falls on a weekend.
 */
export function addWorkingDays(startDateStr: string, workingDays: number): string {
  if (!Number.isInteger(workingDays) || workingDays < 0) {
    throw new Error(`workingDays must be a non-negative integer, got ${workingDays}.`);
  }
  const cursor = parseIsoDate(startDateStr);
  if (workingDays === 0) {
    return formatIsoDate(cursor);
  }

  let added = 0;
  while (added < workingDays) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      added += 1;
    }
  }
  return formatIsoDate(cursor);
}

/**
 * Signed working-day difference from `fromDateStr` to `toDateStr`.
 * - Returns 0 when equal.
 * - Returns positive when `toDateStr` is later than `fromDateStr` (working days remaining).
 * - Returns negative when `toDateStr` is earlier than `fromDateStr` (working days overdue).
 */
export function workingDaysBetween(fromDateStr: string, toDateStr: string): number {
  const from = parseIsoDate(fromDateStr);
  const to = parseIsoDate(toDateStr);

  if (from.getTime() === to.getTime()) {
    return 0;
  }

  const forward = to.getTime() > from.getTime();
  const start = new Date(forward ? from.getTime() : to.getTime());
  const end = new Date(forward ? to.getTime() : from.getTime());

  let count = 0;
  while (start.getTime() < end.getTime()) {
    start.setUTCDate(start.getUTCDate() + 1);
    const day = start.getUTCDay();
    if (day !== 0 && day !== 6) {
      count += 1;
    }
  }
  return forward ? count : -count;
}

export function calendarDaysBetween(fromDateStr: string, toDateStr: string): number {
  const from = parseIsoDate(fromDateStr).getTime();
  const to = parseIsoDate(toDateStr).getTime();
  return Math.round((to - from) / MS_PER_DAY);
}

export function formatDisplayDate(dateStr: string): string {
  const date = parseIsoDate(dateStr);
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatShortDate(dateStr: string): string {
  const date = parseIsoDate(dateStr);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(date);
}
