import type { Reminder } from '@vortex/logic/helper/reminders';

export function splitDue(reminders: readonly Reminder[], now: number): { due: Reminder[]; pending: Reminder[] } {
  const due: Reminder[] = [];
  const pending: Reminder[] = [];
  for (const item of reminders) {
    if (item.dueAt <= now) due.push(item);
    else pending.push(item);
  }
  return { due, pending };
}

export function dueText(reminder: Reminder): string {
  return reminder.kind === 'timer' ? `Timer done — ${reminder.label}` : `Reminder — ${reminder.label}`;
}
