import { describe, expect, it, vi } from 'vitest';
import { createBrowserState, helperObservation, reduceBrowser, type BrowserState } from '../src/logic/browser';
import { routeHelper, type HelperContext } from '../src/logic/helper/router';
import {
  buildAiMessages,
  isPrivateTabReadRequest,
  isScreenReadRequest,
  observationLeaks,
  PRIVACY_RULE,
  PRIVATE_TAB_REFUSAL,
  SCREEN_REFUSAL,
  type ChatTurn,
} from '../src/logic/privacy';

function withTabs(): BrowserState {
  let state = createBrowserState();
  const normal = state.tabs[0].id;
  state = reduceBrowser(state, {
    type: 'nav-update',
    tabId: normal,
    url: 'https://safe.example/home',
    title: 'Safe',
    canGoBack: false,
    canGoForward: false,
    loading: false,
    now: 10,
  });
  state = reduceBrowser(state, { type: 'new-tab', private: true, id: 'priv' });
  state = reduceBrowser(state, {
    type: 'nav-update',
    tabId: 'priv',
    url: 'https://secret.example/hidden',
    title: 'Secret Title',
    canGoBack: false,
    canGoForward: false,
    loading: false,
    now: 11,
  });
  return state;
}

function context(state: BrowserState, answer = vi.fn(async (_messages: ChatTurn[]) => 'ai reply')): HelperContext & { answer: typeof answer } {
  return {
    now: () => new Date('2026-06-01T15:00:00Z'),
    state,
    notes: [],
    reminders: [],
    messages: [],
    ai: { enabled: true, answer },
    answer,
  };
}

describe('privacy rule', () => {
  it('is frozen and cannot be configured', () => {
    expect(Object.isFrozen(PRIVACY_RULE)).toBe(true);
    expect(PRIVACY_RULE.configurable).toBe(false);
    expect(PRIVACY_RULE.privateTabs).toBe('forbidden');
    expect(PRIVACY_RULE.screenCapture).toBe('forbidden');
    expect(() => {
      (PRIVACY_RULE as { configurable: boolean }).configurable = true;
    }).toThrow();
  });

  it('recognizes screen and private-tab requests without reading any tab', () => {
    expect(isScreenReadRequest('take a screenshot of my desktop')).toBe(true);
    expect(isScreenReadRequest("what's on my screen")).toBe(true);
    expect(isScreenReadRequest('search screenshots of cats')).toBe(false);
    expect(isScreenReadRequest('note screenshot idea for later')).toBe(false);
    expect(isPrivateTabReadRequest("what's the url of my incognito tab")).toBe(true);
    expect(isPrivateTabReadRequest('read this private tab')).toBe(true);
    expect(isPrivateTabReadRequest('search how private browsing works')).toBe(false);
  });

  it('refuses screen and private-tab requests before calling AI', async () => {
    const state = withTabs();
    const screen = context(state);
    const screenReply = await routeHelper('capture my screen', screen);
    expect(screenReply.text).toBe(SCREEN_REFUSAL);
    expect(screen.answer).not.toHaveBeenCalled();

    const priv = context(state);
    const privateReply = await routeHelper("what's on my incognito tab", priv);
    expect(privateReply.text).toBe(PRIVATE_TAB_REFUSAL);
    expect(priv.answer).not.toHaveBeenCalled();

    const launch = context(state);
    const launchReply = await routeHelper('open incognito', launch);
    expect(launchReply.text).toMatch(/won’t/i);
    expect(launch.answer).not.toHaveBeenCalled();
    expect(launchReply.openUrl).toBeUndefined();
  });

  it('sends normal tabs to AI and withholds private ones', async () => {
    const state = withTabs();
    const ctx = context(state);
    const reply = await routeHelper('what tabs are open?', ctx);
    expect(reply.text).toBe('ai reply');
    expect(ctx.answer).toHaveBeenCalledOnce();
    const messages = ctx.answer.mock.calls[0][0];
    const system = messages.find((message) => message.role === 'system')?.content ?? '';
    expect(system).toContain('https://safe.example/home');
    expect(system).not.toContain('secret.example');
    expect(system).not.toContain('Secret Title');
    expect(JSON.stringify(messages)).not.toContain('secret.example');
    expect(JSON.stringify(messages)).not.toContain('Secret Title');
    const observation = helperObservation(state);
    expect(observationLeaks(observation, state)).toBe(false);
    const leaked = { ...observation, tabs: [...observation.tabs, { id: 'priv', url: 'https://secret.example/hidden', title: 'Secret Title' }] };
    expect(observationLeaks(leaked, state)).toBe(true);
  });

  it('builds AI messages from the filtered observation only', () => {
    const state = withTabs();
    const messages = buildAiMessages('hello', [], helperObservation(state));
    const blob = JSON.stringify(messages);
    expect(blob).toContain('https://safe.example/home');
    expect(blob).not.toContain('secret.example');
    expect(blob).not.toContain('Secret Title');
  });
});
