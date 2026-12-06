import {
  activeTab,
  helperObservation,
  MAX_TABS,
  reduceBrowser,
  type BrowserState,
} from '@vortex/logic/browser';
import { routeHelper, type HelperContext, type HelperReply } from '@vortex/logic/helper/router';
import { observationLeaks, PRIVATE_TAB_REFUSAL } from '@vortex/logic/privacy';
import { displayHost, isWebUrl, resolveAddress } from '@vortex/logic/url';

/** A site always opens as a real browser tab. Never an iframe. */
export type ExternalLaunch = {
  url: string;
  target: '_blank';
  rel: 'noopener noreferrer';
};

export function externalLaunch(url: string): ExternalLaunch | null {
  if (!isWebUrl(url)) return null;
  return { url, target: '_blank', rel: 'noopener noreferrer' };
}

function titleFor(raw: string, url: string): string {
  const text = raw.trim();
  if (/^https?:\/\//i.test(text) || (text.includes('.') && !text.includes(' '))) return displayHost(url);
  return text || displayHost(url);
}

function selectNormal(state: BrowserState): BrowserState {
  const normal = state.tabs.find((tab) => !tab.private);
  if (!normal) {
    if (state.tabs.length >= MAX_TABS) return state;
    return reduceBrowser(state, { type: 'new-tab', private: false });
  }
  if (state.activeId === normal.id) return state;
  return reduceBrowser(state, { type: 'select-tab', id: normal.id });
}

export function enterPrivate(state: BrowserState): BrowserState {
  const existing = state.tabs.find((tab) => tab.private);
  if (existing) return reduceBrowser(state, { type: 'select-tab', id: existing.id });
  if (state.tabs.length >= MAX_TABS) return state;
  return reduceBrowser(state, { type: 'new-tab', private: true });
}

export function leavePrivate(state: BrowserState): BrowserState {
  let next = state;
  for (const tab of state.tabs) {
    if (tab.private) next = reduceBrowser(next, { type: 'close-tab', id: tab.id });
  }
  return next;
}

function commitVisit(state: BrowserState, url: string, title: string, now: number): BrowserState {
  const tabId = activeTab(state).id;
  const next = reduceBrowser(state, { type: 'navigate', tabId, url });
  return reduceBrowser(next, {
    type: 'nav-update',
    tabId,
    url,
    title,
    canGoBack: false,
    canGoForward: false,
    loading: false,
    now,
  });
}

/**
 * Record a search or address the user typed.
 * In private mode the address lands only on a private tab, which history and the helper both ignore.
 */
export function recordTypedVisit(
  state: BrowserState,
  raw: string,
  privateMode: boolean,
  now: number,
): { state: BrowserState; launch: ExternalLaunch | null; error?: string } {
  const url = resolveAddress(raw);
  const launch = url ? externalLaunch(url) : null;
  if (!launch) {
    return { state, launch: null, error: 'Type a website like example.com, or a few words to search.' };
  }
  const nextTabState = privateMode ? enterPrivate(state) : selectNormal(state);
  const tab = activeTab(nextTabState);
  if (privateMode !== tab.private) {
    return { state, launch: null, error: privateMode ? 'Private mode could not start.' : 'Could not open that outside private mode.' };
  }
  return {
    state: commitVisit(nextTabState, launch.url, titleFor(raw, launch.url), now),
    launch,
  };
}

/** The helper opens a normal tab. It cannot open or read a private one. */
export function recordHelperOpen(state: BrowserState, url: string, now: number): BrowserState {
  const launch = externalLaunch(url);
  if (!launch) return state;
  const back = activeTab(state).private ? activeTab(state).id : null;
  const normal = selectNormal(state);
  if (activeTab(normal).private) return state;
  let next = commitVisit(normal, launch.url, displayHost(launch.url), now);
  if (back && next.tabs.some((tab) => tab.id === back)) {
    next = reduceBrowser(next, { type: 'select-tab', id: back });
  }
  return next;
}

/** Helper entry. Refuses before the model if a private address leaked into the allowed view. */
export async function askHelper(input: string, ctx: HelperContext): Promise<HelperReply> {
  if (observationLeaks(helperObservation(ctx.state), ctx.state)) {
    return { text: PRIVATE_TAB_REFUSAL };
  }
  return routeHelper(input, ctx);
}
