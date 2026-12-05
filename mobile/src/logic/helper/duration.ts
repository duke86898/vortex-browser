const MIN_MS = 1000;
const MAX_MS = 30 * 24 * 60 * 60 * 1000;

const UNIT_MS: Record<string, number> = {
  millisecond: 1,
  milliseconds: 1,
  ms: 1,
  second: 1000,
  seconds: 1000,
  sec: 1000,
  secs: 1000,
  s: 1000,
  minute: 60_000,
  minutes: 60_000,
  min: 60_000,
  mins: 60_000,
  m: 60_000,
  hour: 3_600_000,
  hours: 3_600_000,
  hr: 3_600_000,
  hrs: 3_600_000,
  h: 3_600_000,
  day: 86_400_000,
  days: 86_400_000,
  d: 86_400_000,
};

const UNIT_PATTERN =
  'milliseconds|millisecond|ms|seconds|second|secs|sec|minutes|minute|mins|min|hours|hour|hrs|hr|days|day|h|d|m|s';

export function parseDuration(input: string, options?: { bareAsMinutes?: boolean }): number | null {
  const raw = input.trim().toLowerCase();
  if (!raw) return null;
  if (options?.bareAsMinutes && /^\d+(?:\.\d+)?$/.test(raw)) {
    const ms = Math.round(Number.parseFloat(raw) * 60_000);
    return ms > 0 ? ms : null;
  }
  const token = new RegExp(`^(\\d+(?:\\.\\d+)?)\\s*(${UNIT_PATTERN})\\b`, 'i');
  let rest = raw;
  let total = 0;
  let matched = false;
  while (rest.trim()) {
    rest = rest.trimStart();
    const found = token.exec(rest);
    if (!found) return null;
    const amount = Number.parseFloat(found[1]);
    const mult = UNIT_MS[found[2].toLowerCase()];
    if (!Number.isFinite(amount) || !mult) return null;
    total += amount * mult;
    matched = true;
    rest = rest.slice(found[0].length);
  }
  if (!matched) return null;
  return Math.round(total);
}

export function durationError(ms: number): string | null {
  if (ms < MIN_MS) return 'The shortest timer is 1 second.';
  if (ms > MAX_MS) return 'The longest I can schedule is 30 days.';
  return null;
}

export function formatDuration(ms: number): string {
  let seconds = Math.max(0, Math.round(ms / 1000));
  const days = Math.floor(seconds / 86400);
  seconds -= days * 86400;
  const hours = Math.floor(seconds / 3600);
  seconds -= hours * 3600;
  const minutes = Math.floor(seconds / 60);
  seconds -= minutes * 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} day${days === 1 ? '' : 's'}`);
  if (hours) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
  if (minutes) parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
  if (seconds || parts.length === 0) parts.push(`${seconds} second${seconds === 1 ? '' : 's'}`);
  return parts.slice(0, 2).join(' ');
}

/** `3:30pm`, `15:30`, `3pm`. If that time already passed today, it rolls to tomorrow. */
export function parseClockTime(input: string, now: Date): Date | null {
  const match = input.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const suffix = match[3]?.toLowerCase();
  if (minute > 59 || hour > 23) return null;
  if (suffix) {
    if (hour < 1 || hour > 12) return null;
    if (suffix === 'pm' && hour !== 12) hour += 12;
    if (suffix === 'am' && hour === 12) hour = 0;
  } else if (hour > 23) return null;
  const due = new Date(now.getTime());
  due.setSeconds(0, 0);
  due.setHours(hour, minute, 0, 0);
  if (due.getTime() <= now.getTime()) due.setDate(due.getDate() + 1);
  return due;
}
