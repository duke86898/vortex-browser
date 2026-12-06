import type { BrowserState, HelperObservation } from './browser';

/**
 * HARD RULE — frozen.
 *
 * The helper and any AI feature must never access, capture, or read a private / incognito tab.
 * That includes page contents, addresses, and history from those tabs.
 * The helper must never capture the screen.
 *
 * This object reads no settings file, no environment variable, and no account flag.
 * It has no setter. Nothing in the app can turn the rule off.
 */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value as Record<string, unknown>)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

export const PRIVACY_RULE = deepFreeze({
  id: 'helper-never-reads-private-tabs',
  configurable: false as const,
  screenCapture: 'forbidden' as const,
  privateTabs: 'forbidden' as const,
  privateHistory: 'forbidden' as const,
  summary:
    'The Vortex helper never views, captures, or reads your screen, and never reads private or incognito tabs — not their pages, addresses, or history. This rule is hard-coded.',
});

export const SCREEN_REFUSAL =
  'I can’t do that. I never view, capture, or read your screen, and I never look at other apps. That isn’t a setting — there is no way to turn it on.';

export const PRIVATE_TAB_REFUSAL =
  'I can’t see private tabs. I don’t get their addresses, page contents, or history. That rule isn’t a setting, and nothing can turn it off.';

export const PRIVATE_LAUNCH_REFUSAL =
  'I won’t open a private or incognito tab for you, and I won’t look at one. Use the Private button yourself. I still won’t be able to see that tab.';

const SKIP_SCREEN_CHECK = /^(?:search|google|ddg|duckduckgo|look up|lookup|note|save note)\b/i;

const SCREEN_PATTERNS: readonly RegExp[] = [
  /\bscreenshots?\b/i,
  /\bscreen\s*shots?\b/i,
  /\bscreen\s*capture\b/i,
  /\bscreen\s*record(?:ing)?\b/i,
  /\brecord(?:ing)?\s+(?:the\s+|my\s+|your\s+)?(?:screen|desktop)\b/i,
  /\b(?:capture|grab|snap|photograph)\b(?:\s+\w+){0,5}\s+(?:screen|desktop|window)s?\b/i,
  /\bwhat(?:'s| is)\s+on\s+(?:my\s+|the\s+|your\s+)?(?:screen|desktop)\b/i,
  /\b(?:read|view|see|watch|look at|spy on)\s+(?:my\s+|the\s+|your\s+)?(?:screen|desktop)\b/i,
  /\b(?:list|show|enumerate|inspect)\s+(?:all\s+|my\s+|the\s+|open\s+)*(?:windows|apps|applications)\b/i,
  /\bactive window\b/i,
  /\bother apps?'\s+windows\b/i,
  /\bwhich (?:window|app) is (?:open|focused|in front)\b/i,
];

const PRIVATE_PHRASE =
  /incognito|inprivate|in private|private browsing|private (?:tab|tabs|mode|window|windows|session)|this private tab|my private tab/;

function stripUrls(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\bhttps?:\/\/\S+/gi, ' ')
    .replace(/\bmailto:\S+/gi, ' ')
    .toLowerCase();
}

export function isScreenReadRequest(input: string): boolean {
  const text = input.trim();
  if (!text || SKIP_SCREEN_CHECK.test(text)) return false;
  return SCREEN_PATTERNS.some((pattern) => pattern.test(text));
}

export function isPrivateTabReadRequest(input: string): boolean {
  const text = input.trim();
  if (!text || SKIP_SCREEN_CHECK.test(text)) return false;
  if (/^(?:open|launch|start)\b/i.test(text)) return false;
  return PRIVATE_PHRASE.test(stripUrls(text));
}

export function isPrivateLaunchRequest(input: string): boolean {
  const stripped = stripUrls(input.trim());
  if (!/^(?:open|launch|start)\b/i.test(stripped)) return false;
  return PRIVATE_PHRASE.test(stripped);
}

const PLACEHOLDER_TITLES = new Set(['', 'private', 'private tab', 'new tab', 'home', 'vortex']);

/** Addresses and titles that belong only to private tabs. */
export function privateSecrets(state: BrowserState): string[] {
  const secrets: string[] = [];
  for (const tab of state.tabs) {
    if (!tab.private) continue;
    for (const value of [tab.currentUrl, tab.sourceUrl]) {
      if (value && value.trim().length > 3) secrets.push(value.trim());
    }
    const title = tab.title.trim();
    const shared = state.tabs.some((other) => !other.private && other.title === title);
    if (title && !PLACEHOLDER_TITLES.has(title.toLowerCase()) && !shared) secrets.push(title);
  }
  return secrets;
}

export function textContainsPrivateSecret(text: string, secrets: readonly string[]): boolean {
  const haystack = text.toLowerCase();
  return secrets.some((secret) => secret.length > 0 && haystack.includes(secret.toLowerCase()));
}

export function observationLeaks(observation: HelperObservation, state: BrowserState): boolean {
  return textContainsPrivateSecret(JSON.stringify(observation), privateSecrets(state));
}

export type ChatTurn = { role: 'system' | 'user' | 'assistant'; content: string };

/**
 * Messages for the optional AI. Built only from a helper observation, which has already
 * dropped private tabs. Browser history is not attached. Page text is not attached.
 */
export function buildAiMessages(userText: string, prior: readonly ChatTurn[], observation: HelperObservation): ChatTurn[] {
  const lines = observation.tabs.length
    ? observation.tabs.map((tab) => `- ${tab.title || 'Tab'}: ${tab.url ?? 'home'}`).join('\n')
    : '(none)';
  const system = [
    'You are the helper built into the Vortex phone browser.',
    'You cannot see, capture, record, or read the screen, and you cannot see other apps.',
    'You cannot see private or incognito tabs. They are never included below. You have no page contents.',
    'If asked about a private tab, the screen, or another app, say you cannot do that.',
    'Normal tabs:',
    lines,
  ].join('\n');
  const history = prior.filter((message) => message.role !== 'system').slice(-10);
  return [{ role: 'system', content: system }, ...history, { role: 'user', content: userText }];
}
