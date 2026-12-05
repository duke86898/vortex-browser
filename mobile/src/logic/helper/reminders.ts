import { durationError, formatDuration, parseClockTime, parseDuration } from './duration';
import { createShortId } from '../ids';

export type Reminder = {
  id: string;
  kind: 'timer' | 'reminder';
  label: string;
  dueAt: number;
};

export type ReminderCommand =
  | { kind: 'list'; which: 'reminders' | 'timers' | 'all' }
  | { kind: 'cancel'; id: string }
  | { kind: 'timer'; ms: number; label: string }
  | { kind: 'reminder'; dueAt: number; label: string }
  | { kind: 'invalid'; text: string };

const LOOKS =
  /^(?:remind me(?:\b.*)?|reminders?|list reminders?|timers?|list timers?|scheduled|list scheduled|what(?:'s| is) scheduled|timer(?:\b.*)?|set\s+(?:a\s+)?timer(?:\b.*)?|set\s+(?:a\s+)?reminder(?:\b.*)?|cancel(?:\s+(?:the\s+)?(?:reminder|timer))?\s+#?[a-z0-9]{3,12})\s*$/i;

export function parseReminderCommand(input: string, now: Date): ReminderCommand | null {
  const text = input.trim().replace(/\s+/g, ' ');
  if (!LOOKS.test(text)) return null;
  if (/^(?:reminders|list reminders)$/i.test(text)) return { kind: 'list', which: 'reminders' };
  if (/^(?:timers|list timers)$/i.test(text)) return { kind: 'list', which: 'timers' };
  if (/^(?:scheduled|list scheduled|what(?:'s| is) scheduled)$/i.test(text)) return { kind: 'list', which: 'all' };
  const cancel = text.match(/^cancel(?:\s+(?:the\s+)?(?:reminder|timer))?\s+#?([a-z0-9]{3,12})\s*$/i);
  if (cancel) return { kind: 'cancel', id: cancel[1].toLowerCase() };
  const timer = text.match(/^(?:set\s+(?:a\s+)?)?timer\s+(?:for\s+)?(.+)$/i);
  if (timer) return parseTimerTail(timer[1]);
  const reminder = text.match(/^remind me\s+(.+)$/i) ?? text.match(/^set\s+(?:a\s+)?reminder\s+(.+)$/i);
  if (reminder) return parseReminderTail(reminder[1], now);
  return { kind: 'invalid', text: 'Try `timer 5m`, `remind me in 10 minutes to stretch`, `reminders`, or `cancel` plus an id.' };
}

function parseTimerTail(tail: string): ReminderCommand {
  const split = splitDuration(tail, true);
  if (!split) return { kind: 'invalid', text: 'Tell me how long. For example: `timer 5m` or `timer 25 minutes pomodoro`.' };
  const range = durationError(split.ms);
  if (range) return { kind: 'invalid', text: range };
  return { kind: 'timer', ms: split.ms, label: split.label || 'Timer' };
}

function parseReminderTail(tail: string, now: Date): ReminderCommand {
  if (/^in\s+/i.test(tail)) {
    const rest = tail.replace(/^in\s+/i, '');
    for (const part of splitKeyword(rest, 'to')) {
      const ms = parseDuration(part.left);
      if (ms && part.right) {
        const range = durationError(ms);
        if (range) return { kind: 'invalid', text: range };
        return { kind: 'reminder', dueAt: now.getTime() + ms, label: part.right };
      }
    }
  }
  if (/^to\s+/i.test(tail)) {
    const rest = tail.replace(/^to\s+/i, '');
    for (const part of [...splitKeyword(rest, 'in')].reverse()) {
      const ms = parseDuration(part.right);
      if (ms && part.left) {
        const range = durationError(ms);
        if (range) return { kind: 'invalid', text: range };
        return { kind: 'reminder', dueAt: now.getTime() + ms, label: part.left };
      }
    }
    for (const part of [...splitKeyword(rest, 'at')].reverse()) {
      const when = parseClockTime(part.right, now);
      if (when && part.left) return { kind: 'reminder', dueAt: when.getTime(), label: part.left };
    }
  }
  if (/^at\s+/i.test(tail)) {
    const rest = tail.replace(/^at\s+/i, '');
    for (const part of splitKeyword(rest, 'to')) {
      const when = parseClockTime(part.left, now);
      if (when && part.right) return { kind: 'reminder', dueAt: when.getTime(), label: part.right };
    }
  }
  return { kind: 'invalid', text: 'Try `remind me in 10 minutes to stretch` or `remind me at 3:30pm to call Sam`.' };
}

function splitDuration(tail: string, bareAsMinutes: boolean): { ms: number; label: string } | null {
  const parts = tail.trim().split(/\s+/);
  for (let count = parts.length; count >= 1; count -= 1) {
    const candidate = parts.slice(0, count).join(' ');
    const ms = parseDuration(candidate, { bareAsMinutes });
    if (ms !== null) return { ms, label: parts.slice(count).join(' ').trim() };
  }
  return null;
}

function splitKeyword(input: string, keyword: string): { left: string; right: string }[] {
  const lower = input.toLowerCase();
  const needle = ` ${keyword} `;
  const out: { left: string; right: string }[] = [];
  let from = 0;
  while (from < lower.length) {
    const at = lower.indexOf(needle, from);
    if (at < 0) break;
    out.push({ left: input.slice(0, at).trim(), right: input.slice(at + needle.length).trim() });
    from = at + needle.length;
  }
  return out;
}

export function activeReminders(reminders: readonly Reminder[], now: number, which: 'reminders' | 'timers' | 'all' = 'all'): Reminder[] {
  return reminders
    .filter((item) => item.dueAt > now)
    .filter((item) => (which === 'all' ? true : which === 'timers' ? item.kind === 'timer' : item.kind === 'reminder'))
    .slice()
    .sort((a, b) => a.dueAt - b.dueAt);
}

export function applyReminderCommand(
  reminders: readonly Reminder[],
  command: ReminderCommand,
  now: number,
  id = createShortId(),
): { reminders: Reminder[]; text: string } {
  if (command.kind === 'invalid') return { reminders: [...reminders], text: command.text };
  if (command.kind === 'list') {
    const items = activeReminders(reminders, now, command.which);
    if (!items.length) {
      const empty =
        command.which === 'timers'
          ? 'No timers set.'
          : command.which === 'reminders'
            ? 'No reminders set.'
            : 'Nothing scheduled. Try `timer 5m` or `remind me in 10 minutes to stretch`.';
      return { reminders: [...reminders], text: empty };
    }
    const text = items
      .map((item) => {
        const clock = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(item.dueAt));
        const delta = item.dueAt - now;
        return `${item.id} · ${item.kind} · ${item.label} · ${clock} · in ${formatDuration(delta)}`;
      })
      .join('\n');
    return { reminders: [...reminders], text };
  }
  if (command.kind === 'cancel') {
    const match = reminders.filter((item) => item.id.toLowerCase().startsWith(command.id) && item.dueAt > now - 1000);
    if (match.length !== 1) {
      return {
        reminders: [...reminders],
        text: match.length === 0 ? `I don’t have an active timer or reminder with id ${command.id}.` : 'That matches more than one. Use the full id.',
      };
    }
    return { reminders: reminders.filter((item) => item.id !== match[0].id), text: `Cancelled ${match[0].id}.` };
  }
  if (command.kind === 'timer') {
    const item: Reminder = { id, kind: 'timer', label: command.label, dueAt: now + command.ms };
    return { reminders: [...reminders, item], text: `Timer ${item.id} set for ${formatDuration(command.ms)} — ${item.label}.` };
  }
  const item: Reminder = { id, kind: 'reminder', label: command.label, dueAt: command.dueAt };
  return {
    reminders: [...reminders, item],
    text: `Reminder ${item.id} set in ${formatDuration(command.dueAt - now)} — ${item.label}.`,
  };
}
