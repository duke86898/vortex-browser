import type { BrowserState } from '../browser';
import { helperObservation } from '../browser';
import { answerDateTime } from './datetime';
import { tryMath } from './math';
import { applyNoteCommand, parseNoteCommand, type Note } from './notes';
import { planOpen } from './open';
import {
  buildAiMessages,
  isPrivateLaunchRequest,
  isPrivateTabReadRequest,
  isScreenReadRequest,
  observationLeaks,
  privateSecrets,
  PRIVATE_LAUNCH_REFUSAL,
  PRIVATE_TAB_REFUSAL,
  SCREEN_REFUSAL,
  textContainsPrivateSecret,
  type ChatTurn,
} from '../privacy';
import { applyReminderCommand, parseReminderCommand, type Reminder } from './reminders';
import { convertPhrase } from './units';

export type HelperReply = {
  text: string;
  notes?: Note[];
  reminders?: Reminder[];
  openUrl?: string;
};

export type HelperContext = {
  now: () => Date;
  state: BrowserState;
  notes: readonly Note[];
  reminders: readonly Reminder[];
  messages: readonly { role: 'user' | 'helper'; text: string }[];
  ai: {
    enabled: boolean;
    answer: (messages: ChatTurn[]) => Promise<string>;
  };
};

const HELP = [
  'Here is what I can do on this phone:',
  '• timer 25m pomodoro',
  '• remind me in 10 minutes to stretch',
  '• reminders',
  '• cancel ab12cd',
  '• note Buy milk',
  '• notes',
  '• search notes milk',
  '• delete note ab12cd',
  '• 2 * (3 + 4)',
  '• 20% of 80',
  '• 10 km to miles',
  '• 32 f to c',
  '• 1 GiB to MiB',
  '• open https://example.com',
  '• search weather',
  '• time',
  '• time in Tokyo',
  '• date',
  '',
  'I never see private tabs, and I never see your screen. For other questions, paste an API key in Helper settings. It stays on this phone.',
].join('\n');

function helpText(input: string): string | null {
  const text = input.trim();
  if (!/^help\b/i.test(text)) return null;
  const topic = text.replace(/^help\s*/i, '').trim().toLowerCase();
  if (!topic) return HELP;
  if (topic.startsWith('note')) return 'Notes stay on this phone. `note Buy milk`, `notes`, `search notes milk`, `delete note` plus the id.';
  if (topic.startsWith('remind') || topic === 'timer' || topic === 'timers') {
    return 'Timers and reminders use a notification. `timer 25m pomodoro`, `remind me in 10 minutes to stretch`, `reminders`, `cancel` plus the id.';
  }
  return HELP;
}

/**
 * Built-in skills run first. The model is only asked when no skill matches,
 * and only with a view of the browser that has private tabs removed.
 * Screen and private-tab requests stop here and never call the model.
 */
export async function routeHelper(input: string, ctx: HelperContext): Promise<HelperReply> {
  const text = input.trim();
  if (!text) return { text: 'Type a request, or say `help`.' };
  if (text.length > 4000) return { text: 'That message is too long. Try something under 4,000 characters.' };
  if (isScreenReadRequest(text)) return { text: SCREEN_REFUSAL };
  if (isPrivateTabReadRequest(text)) return { text: PRIVATE_TAB_REFUSAL };
  if (isPrivateLaunchRequest(text)) return { text: PRIVATE_LAUNCH_REFUSAL };

  const help = helpText(text);
  if (help) return { text: help };

  const now = ctx.now();
  const reminder = parseReminderCommand(text, now);
  if (reminder) {
    const result = applyReminderCommand(ctx.reminders, reminder, now.getTime());
    return { text: result.text, reminders: result.reminders };
  }

  const note = parseNoteCommand(text);
  if (note) {
    const result = applyNoteCommand(ctx.notes, note, now.getTime());
    return { text: result.text, notes: result.notes };
  }

  const converted = convertPhrase(text);
  if (converted) return { text: converted };

  const math = tryMath(text);
  if (math) return { text: math };

  const when = answerDateTime(text, now);
  if (when) return { text: when };

  const opened = planOpen(text);
  if (opened) return { text: opened.text, openUrl: opened.url };

  if (/^(hi|hello|hey|thanks|thank you|yo)[.!]?$/i.test(text)) {
    return { text: 'Hi. Say `help` to see reminders, notes, math, and the rest. I can’t see private tabs or your screen.' };
  }

  if (ctx.ai.enabled) {
    const observation = helperObservation(ctx.state);
    if (observationLeaks(observation, ctx.state)) return { text: PRIVATE_TAB_REFUSAL };
    const prior = ctx.messages.map((message) => ({
      role: message.role === 'helper' ? ('assistant' as const) : ('user' as const),
      content: message.text,
    }));
    const messages = buildAiMessages(text, prior, observation);
    const system = messages.find((message) => message.role === 'system')?.content ?? '';
    if (textContainsPrivateSecret(system, privateSecrets(ctx.state))) return { text: PRIVATE_TAB_REFUSAL };
    try {
      const answer = (await ctx.ai.answer(messages)).trim();
      return { text: answer || 'The AI service sent an empty reply. Local commands still work — try `help`.' };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'the request failed';
      return { text: `The AI service didn’t answer (${message}). Local commands still work — try \`help\`.` };
    }
  }

  return {
    text: 'I don’t have a built-in command for that, and no AI key is saved. Try `help`, `timer 5m`, `note Buy milk`, `12 * 8`, or `time`. To ask free-form questions, open Helper settings and paste an API key. The key stays on this phone.',
  };
}
