import { describe, expect, it } from 'vitest';
import { createBrowserState } from '../src/logic/browser';
import { answerDateTime } from '../src/logic/helper/datetime';
import { tryMath } from '../src/logic/helper/math';
import { applyNoteCommand, parseNoteCommand } from '../src/logic/helper/notes';
import { planOpen } from '../src/logic/helper/open';
import { applyReminderCommand, parseReminderCommand } from '../src/logic/helper/reminders';
import { routeHelper, type HelperContext } from '../src/logic/helper/router';
import { convertPhrase } from '../src/logic/helper/units';

const NOW = new Date('2026-06-01T15:00:00Z');

function ctx(partial: Partial<HelperContext> = {}): HelperContext {
  return {
    now: () => NOW,
    state: createBrowserState(),
    notes: [],
    reminders: [],
    messages: [],
    ai: { enabled: false, answer: async () => 'nope' },
    ...partial,
  };
}

describe('helper skills', () => {
  it('does math without calling out', () => {
    expect(tryMath('2 * (3 + 4)')).toBe('14');
    expect(tryMath('20% of 80')).toBe('16');
    expect(tryMath('calc sqrt(81)')).toBe('9');
    expect(tryMath('2^8')).toBe('256');
    expect(tryMath('1/0')).toMatch(/zero/);
  });

  it('converts units', () => {
    expect(convertPhrase('10 km to miles')).toBe('10 km = 6.213712 mi');
    expect(convertPhrase('32 f to c')).toBe('32 °F = 0 °C');
    expect(convertPhrase('1 GiB to MiB')).toBe('1 GiB = 1024 MiB');
    expect(convertPhrase('hello there')).toBeNull();
  });

  it('answers the date and a city time', () => {
    expect(answerDateTime('time', NOW)).toMatch(/It’s /);
    const tokyo = answerDateTime('time in Tokyo', NOW);
    expect(tokyo).toMatch(/Tokyo/);
    expect(tokyo).toMatch(/\d/);
    expect(answerDateTime('date', NOW)).toMatch(/2026/);
  });

  it('sets timers and reminders and cancels them', () => {
    const timer = parseReminderCommand('timer 25m pomodoro', NOW);
    expect(timer).toMatchObject({ kind: 'timer', ms: 25 * 60_000, label: 'pomodoro' });
    const added = applyReminderCommand([], timer!, NOW.getTime(), 'ab12cd');
    expect(added.text).toMatch(/ab12cd/);
    expect(added.reminders[0].dueAt).toBe(NOW.getTime() + 25 * 60_000);

    const reminder = parseReminderCommand('remind me in 10 minutes to stretch', NOW);
    expect(reminder).toMatchObject({ kind: 'reminder', label: 'stretch' });
    const both = applyReminderCommand(added.reminders, reminder!, NOW.getTime(), 'cd34ef');
    expect(both.reminders).toHaveLength(2);

    const listed = applyReminderCommand(both.reminders, { kind: 'list', which: 'all' }, NOW.getTime());
    expect(listed.text).toMatch(/stretch/);
    const cancelled = applyReminderCommand(both.reminders, { kind: 'cancel', id: 'ab12cd' }, NOW.getTime());
    expect(cancelled.reminders.map((item) => item.id)).toEqual(['cd34ef']);
  });

  it('saves, searches, and deletes notes', () => {
    const add = parseNoteCommand('note Buy milk');
    const saved = applyNoteCommand([], add!, 10, 'note01');
    expect(saved.notes[0].text).toBe('Buy milk');
    const found = applyNoteCommand(saved.notes, { kind: 'search', query: 'milk' }, 11);
    expect(found.text).toMatch(/Buy milk/);
    const removed = applyNoteCommand(saved.notes, { kind: 'delete', id: 'note01' }, 12);
    expect(removed.notes).toEqual([]);
  });

  it('opens a search or URL in a normal tab and refuses private launches', () => {
    expect(planOpen('search electron security')).toMatchObject({
      url: 'https://www.google.com/search?q=electron%20security',
    });
    expect(planOpen('open https://example.com')).toMatchObject({ url: 'https://example.com' });
    expect(planOpen('open https://example.com/incognito-mode')?.url).toBe('https://example.com/incognito-mode');
    expect(planOpen('open incognito')?.url).toBeUndefined();
    expect(planOpen('open screenshot')?.text).toMatch(/screen/i);
  });

  it('routes built-in commands ahead of AI and explains a missing key', async () => {
    let called = false;
    const reply = await routeHelper('12 * 8', ctx({ ai: { enabled: true, answer: async () => { called = true; return 'ai'; } } }));
    expect(reply.text).toBe('96');
    expect(called).toBe(false);

    const missing = await routeHelper('what is the capital of France', ctx());
    expect(missing.text).toMatch(/no AI key/);
    expect(missing.openUrl).toBeUndefined();
  });

  it('opens helper links only through the openUrl field', async () => {
    const reply = await routeHelper('open https://example.com', ctx());
    expect(reply.openUrl).toBe('https://example.com');
    expect(JSON.stringify(reply)).not.toContain('private');
  });
});
