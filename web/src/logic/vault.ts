import type { BrowserState } from '@vortex/logic/browser';
import type { Note } from '@vortex/logic/helper/notes';
import type { Reminder } from '@vortex/logic/helper/reminders';
import { fromPersisted, persistedHasSecretField, toPersisted, type ChatMessage } from '@vortex/logic/persist';

/** Ordinary Vortex data. The API key is never written here. */
export const DATA_KEY = 'vortex-web.v1';
/** API key, endpoint, and model. This is the only localStorage entry that may hold a key. */
export const AI_KEY = 'vortex-web.ai';

export type AiSettings = { apiKey: string; apiUrl: string; model: string };

const DEFAULT_AI: AiSettings = {
  apiKey: '',
  apiUrl: 'https://api.openai.com/v1/chat/completions',
  model: 'gpt-4o-mini',
};

export function encodeVault(input: {
  browser: BrowserState;
  notes: readonly Note[];
  reminders: readonly Reminder[];
  messages: readonly ChatMessage[];
}): string {
  const data = toPersisted({
    browser: input.browser,
    notes: input.notes,
    reminders: input.reminders,
    messages: input.messages,
    users: [],
    sessionEmail: null,
  });
  if (persistedHasSecretField(data)) {
    throw new Error('Refusing to save browser data that contains a secret.');
  }
  return JSON.stringify(data);
}

export function decodeVault(raw: string | null) {
  if (!raw) return null;
  try {
    return fromPersisted(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function encodeAi(settings: AiSettings): string {
  return JSON.stringify({
    apiKey: settings.apiKey,
    apiUrl: settings.apiUrl,
    model: settings.model,
  });
}

export function decodeAi(raw: string | null): AiSettings {
  if (!raw) return { ...DEFAULT_AI };
  try {
    const data = JSON.parse(raw) as Partial<AiSettings>;
    return {
      apiKey: typeof data.apiKey === 'string' ? data.apiKey : '',
      apiUrl: typeof data.apiUrl === 'string' && data.apiUrl.trim() ? data.apiUrl : DEFAULT_AI.apiUrl,
      model: typeof data.model === 'string' && data.model.trim() ? data.model : DEFAULT_AI.model,
    };
  } catch {
    return { ...DEFAULT_AI };
  }
}
