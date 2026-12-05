import { describe, expect, it } from 'vitest';
import {
  activeTab,
  createBrowserState,
  helperObservation,
  MAX_TABS,
  openFromHelper,
  reduceBrowser,
  savableTabs,
} from '../src/logic/browser';
import { fromPersisted, toPersisted } from '../src/logic/persist';

const NOW = 1_700_000_000_000;

function visit(state: ReturnType<typeof createBrowserState>, tabId: string, url: string, title: string, loading = false) {
  return reduceBrowser(state, {
    type: 'nav-update',
    tabId,
    url,
    title,
    canGoBack: true,
    canGoForward: false,
    loading,
    now: NOW,
  });
}

describe('tabs and history', () => {
  it('opens, switches, and closes tabs', () => {
    let state = createBrowserState();
    state = reduceBrowser(state, { type: 'new-tab', id: 'second' });
    expect(state.tabs).toHaveLength(2);
    expect(state.activeId).toBe('second');
    state = reduceBrowser(state, { type: 'close-tab', id: 'second' });
    expect(state.tabs).toHaveLength(1);
    expect(activeTab(state).private).toBe(false);
  });

  it('stops at the tab limit', () => {
    let state = createBrowserState();
    for (let i = 0; i < MAX_TABS + 3; i++) state = reduceBrowser(state, { type: 'new-tab', id: `t${i}` });
    expect(state.tabs).toHaveLength(MAX_TABS);
  });

  it('records a normal visit and skips a private visit', () => {
    let state = createBrowserState();
    const normal = activeTab(state).id;
    state = visit(state, normal, 'https://safe.example/page', 'Safe Page');
    expect(state.history.map((entry) => entry.url)).toEqual(['https://safe.example/page']);

    state = reduceBrowser(state, { type: 'new-tab', private: true, id: 'priv' });
    const before = state.history;
    state = visit(state, 'priv', 'https://secret.example/hidden', 'Secret Title');
    expect(state.history).toBe(before);
    expect(state.history).toEqual(before);
    expect(activeTab(state).currentUrl).toBe('https://secret.example/hidden');
    expect(activeTab(state).private).toBe(true);
  });

  it('does not record the same address twice while it stays loaded', () => {
    let state = createBrowserState();
    const id = activeTab(state).id;
    state = visit(state, id, 'https://example.com', 'Example');
    state = visit(state, id, 'https://example.com', 'Example');
    expect(state.history).toHaveLength(1);
  });

  it('opens helper links as normal tabs', () => {
    let state = reduceBrowser(createBrowserState(), { type: 'new-tab', private: true, id: 'priv' });
    state = openFromHelper(state, 'https://example.com', 'from-helper');
    const opened = state.tabs.find((tab) => tab.id === 'from-helper');
    expect(opened?.private).toBe(false);
    expect(opened?.sourceUrl).toBe('https://example.com');
  });

  it('drops private tabs when saving and leaves the API key out', () => {
    let state = createBrowserState();
    state = visit(state, activeTab(state).id, 'https://safe.example', 'Safe');
    state = reduceBrowser(state, { type: 'new-tab', private: true, id: 'priv' });
    state = visit(state, 'priv', 'https://secret.example/hidden', 'Secret Title');
    const saved = savableTabs(state);
    expect(saved.tabs.some((tab) => tab.id === 'priv')).toBe(false);
    const persisted = toPersisted({
      browser: state,
      notes: [],
      reminders: [],
      messages: [],
      users: [],
      sessionEmail: null,
    });
    const blob = JSON.stringify(persisted);
    expect(blob).not.toContain('secret.example');
    expect(blob).not.toContain('Secret Title');
    expect(blob).toContain('safe.example');
    expect(blob).not.toContain('apiKey');
    const restored = fromPersisted(persisted);
    expect(restored?.browser.tabs.every((tab) => tab.private === false)).toBe(true);
    expect(restored?.browser.history.map((entry) => entry.url)).toEqual(['https://safe.example']);
  });
});

describe('helper observation', () => {
  it('omits private addresses, titles, and history', () => {
    let state = createBrowserState();
    state = visit(state, activeTab(state).id, 'https://safe.example/home', 'Safe');
    state = reduceBrowser(state, { type: 'new-tab', private: true, id: 'priv' });
    state = visit(state, 'priv', 'https://secret.example/hidden', 'Secret Title');
    const observation = helperObservation(state);
    const blob = JSON.stringify(observation);
    expect(blob).toContain('https://safe.example/home');
    expect(blob).not.toContain('secret.example');
    expect(blob).not.toContain('Secret Title');
    expect(observation.tabs.every((tab) => tab.id !== 'priv')).toBe(true);
    expect(observation.history.map((entry) => entry.url)).toEqual(['https://safe.example/home']);
    for (const tab of observation.tabs) {
      expect(Object.keys(tab).sort()).toEqual(['id', 'title', 'url']);
    }
  });
});
