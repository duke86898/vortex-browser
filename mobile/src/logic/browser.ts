import { emptyBookmarks, type BookmarkStore } from './bookmarks';
import { createId } from './ids';
import { DEFAULT_SETTINGS, type Settings } from './themes';
import { isWebUrl } from './url';

export const MAX_TABS = 8;
export const DEFAULT_FAVORITES = [
  'https://youtube.com',
  'https://twitch.tv',
  'https://reddit.com',
  'https://discord.com',
];

export type Tab = {
  id: string;
  private: boolean;
  sourceUrl: string | null;
  currentUrl: string | null;
  /** Last URL written to history. Private tabs never write history. */
  recordedUrl: string | null;
  title: string;
  canGoBack: boolean;
  canGoForward: boolean;
  loading: boolean;
};

export type HistoryEntry = {
  id: string;
  url: string;
  title: string;
  visitedAt: number;
};

export type BrowserState = {
  tabs: Tab[];
  activeId: string;
  favorites: string[];
  bookmarks: BookmarkStore;
  history: HistoryEntry[];
  settings: Settings;
  blockedCount: number;
};

export type BrowserAction =
  | { type: 'new-tab'; private?: boolean; url?: string | null; id?: string }
  | { type: 'close-tab'; id: string }
  | { type: 'select-tab'; id: string }
  | { type: 'navigate'; tabId: string; url: string }
  | { type: 'home'; tabId: string }
  | { type: 'nav-update'; tabId: string; url: string; title: string; canGoBack: boolean; canGoForward: boolean; loading: boolean; now: number }
  | { type: 'toggle-favorite'; url: string }
  | { type: 'set-bookmarks'; bookmarks: BookmarkStore }
  | { type: 'patch-settings'; settings: Partial<Settings> }
  | { type: 'note-blocked' }
  | { type: 'clear-history' }
  | { type: 'remove-history'; id: string }
  | {
      type: 'hydrate';
      tabs: Tab[];
      activeId: string;
      favorites: string[];
      bookmarks: BookmarkStore;
      history: HistoryEntry[];
      settings: Settings;
      blockedCount: number;
    };

export function createTab(options: { id?: string; private?: boolean; url?: string | null } = {}): Tab {
  const url = options.url ?? null;
  const isPrivate = options.private === true;
  return {
    id: options.id ?? createId(),
    private: isPrivate,
    sourceUrl: url,
    currentUrl: url,
    recordedUrl: null,
    title: isPrivate ? 'Private tab' : url ? url : 'Home',
    canGoBack: false,
    canGoForward: false,
    loading: false,
  };
}

export function createBrowserState(): BrowserState {
  const tab = createTab();
  return {
    tabs: [tab],
    activeId: tab.id,
    favorites: [...DEFAULT_FAVORITES],
    bookmarks: emptyBookmarks(),
    history: [],
    settings: { ...DEFAULT_SETTINGS },
    blockedCount: 0,
  };
}

export function activeTab(state: BrowserState): Tab {
  return state.tabs.find((tab) => tab.id === state.activeId) ?? state.tabs[0];
}

function replaceTab(state: BrowserState, tab: Tab): BrowserState {
  return { ...state, tabs: state.tabs.map((item) => (item.id === tab.id ? tab : item)) };
}

function remember(state: BrowserState, url: string, title: string, now: number): BrowserState {
  if (!isWebUrl(url)) return state;
  const entry: HistoryEntry = { id: createId(), url, title: title.trim() || url, visitedAt: now };
  return { ...state, history: [entry, ...state.history].slice(0, 400) };
}

export function reduceBrowser(state: BrowserState, action: BrowserAction): BrowserState {
  switch (action.type) {
    case 'new-tab': {
      if (state.tabs.length >= MAX_TABS) return state;
      const url = action.url && isWebUrl(action.url) ? action.url : action.url === null ? null : null;
      const tab = createTab({ id: action.id, private: action.private === true, url });
      return { ...state, tabs: [...state.tabs, tab], activeId: tab.id };
    }
    case 'close-tab': {
      const remaining = state.tabs.filter((tab) => tab.id !== action.id);
      if (remaining.length === state.tabs.length) return state;
      if (remaining.length === 0) {
        const tab = createTab();
        return { ...state, tabs: [tab], activeId: tab.id };
      }
      const activeId = state.activeId === action.id ? remaining[remaining.length - 1].id : state.activeId;
      return { ...state, tabs: remaining, activeId };
    }
    case 'select-tab':
      return state.tabs.some((tab) => tab.id === action.id) ? { ...state, activeId: action.id } : state;
    case 'navigate': {
      if (!isWebUrl(action.url)) return state;
      const tab = state.tabs.find((item) => item.id === action.tabId);
      if (!tab) return state;
      return replaceTab(state, {
        ...tab,
        sourceUrl: action.url,
        currentUrl: action.url,
        recordedUrl: null,
        title: action.url,
        loading: true,
      });
    }
    case 'home': {
      const tab = state.tabs.find((item) => item.id === action.tabId);
      if (!tab) return state;
      return replaceTab(state, {
        ...tab,
        sourceUrl: null,
        currentUrl: null,
        title: tab.private ? 'Private tab' : 'Home',
        canGoBack: false,
        canGoForward: false,
        loading: false,
      });
    }
    case 'nav-update': {
      const tab = state.tabs.find((item) => item.id === action.tabId);
      if (!tab) return state;
      const title = action.title.trim() || tab.title;
      let next = replaceTab(state, {
        ...tab,
        currentUrl: action.url || tab.currentUrl,
        title,
        canGoBack: action.canGoBack,
        canGoForward: action.canGoForward,
        loading: action.loading,
      });
      const url = action.url;
      if (!tab.private && !action.loading && isWebUrl(url) && tab.recordedUrl !== url) {
        next = remember(next, url, title, action.now);
        next = replaceTab(next, { ...next.tabs.find((item) => item.id === tab.id)!, recordedUrl: url });
      }
      return next;
    }
    case 'toggle-favorite': {
      if (!isWebUrl(action.url)) return state;
      const exists = state.favorites.includes(action.url);
      const favorites = exists ? state.favorites.filter((url) => url !== action.url) : [...state.favorites, action.url];
      return { ...state, favorites };
    }
    case 'set-bookmarks':
      return { ...state, bookmarks: action.bookmarks };
    case 'patch-settings':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'note-blocked':
      return { ...state, blockedCount: state.blockedCount + 1 };
    case 'clear-history':
      return { ...state, history: [] };
    case 'remove-history':
      return { ...state, history: state.history.filter((entry) => entry.id !== action.id) };
    case 'hydrate': {
      const tabs = action.tabs.map((tab) => ({ ...tab, private: false as const }));
      const activeId = tabs.some((tab) => tab.id === action.activeId) ? action.activeId : tabs[0]?.id;
      if (!tabs.length || !activeId) return state;
      return {
        ...state,
        tabs,
        activeId,
        favorites: action.favorites,
        bookmarks: action.bookmarks,
        history: action.history,
        settings: action.settings,
        blockedCount: action.blockedCount,
      };
    }
    default:
      return state;
  }
}

/** The helper opens a normal tab. There is no way for it to request a private one. */
export function openFromHelper(state: BrowserState, url: string, id?: string): BrowserState {
  if (!isWebUrl(url)) return state;
  return reduceBrowser(state, { type: 'new-tab', private: false, url, id });
}

export type HelperTabView = { id: string; url: string | null; title: string };

export type HelperObservation = {
  tabs: HelperTabView[];
  history: { url: string; title: string; visitedAt: number }[];
};

/**
 * The only browser snapshot the helper and AI are allowed to see.
 * Private tabs are left out entirely. History is the saved list, which never receives private visits.
 */
export function helperObservation(state: BrowserState): HelperObservation {
  return {
    tabs: state.tabs
      .filter((tab) => tab.private === false)
      .map((tab) => ({ id: tab.id, url: tab.currentUrl, title: tab.title })),
    history: state.history.map((entry) => ({ url: entry.url, title: entry.title, visitedAt: entry.visitedAt })),
  };
}

export type SavedTab = { id: string; sourceUrl: string | null; currentUrl: string | null; title: string };

/** Private tabs are dropped here so they are gone after the app restarts. */
export function savableTabs(state: BrowserState): { tabs: SavedTab[]; activeId: string | null } {
  const tabs = state.tabs
    .filter((tab) => tab.private === false)
    .map((tab) => ({ id: tab.id, sourceUrl: tab.sourceUrl, currentUrl: tab.currentUrl, title: tab.title }));
  const active = state.tabs.find((tab) => tab.id === state.activeId && tab.private === false);
  return { tabs, activeId: active?.id ?? tabs[0]?.id ?? null };
}

export function restoreTabs(saved: SavedTab[], activeId: string | null): Pick<BrowserState, 'tabs' | 'activeId'> {
  const tabs = saved.filter((tab) => tab && typeof tab.id === 'string').map((tab) => ({
    id: tab.id,
    private: false as const,
    sourceUrl: tab.sourceUrl,
    currentUrl: tab.currentUrl,
    recordedUrl: tab.currentUrl,
    title: tab.title || 'Home',
    canGoBack: false,
    canGoForward: false,
    loading: false,
  }));
  if (!tabs.length) {
    const tab = createTab();
    return { tabs: [tab], activeId: tab.id };
  }
  return { tabs, activeId: tabs.some((tab) => tab.id === activeId) ? activeId! : tabs[0].id };
}
