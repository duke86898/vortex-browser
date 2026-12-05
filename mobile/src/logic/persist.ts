import type { UserRecord } from './auth';
import { emptyBookmarks, type BookmarkStore } from './bookmarks';
import { createBrowserState, restoreTabs, savableTabs, type BrowserState, type HistoryEntry, type SavedTab } from './browser';
import type { Note } from './helper/notes';
import type { Reminder } from './helper/reminders';
import { DEFAULT_SETTINGS, isWallpaperId, type Settings } from './themes';

export type ChatMessage = { id: string; role: 'user' | 'helper'; text: string };

/**
 * Everything Vortex saves in ordinary phone storage.
 * The API key is intentionally absent — it lives in the secure keychain / keystore.
 * Private tabs are absent too.
 */
export type PersistedData = {
  version: 1;
  tabs: SavedTab[];
  activeId: string | null;
  favorites: string[];
  bookmarks: BookmarkStore;
  history: HistoryEntry[];
  settings: Settings;
  blockedCount: number;
  notes: Note[];
  reminders: Reminder[];
  messages: ChatMessage[];
  users: UserRecord[];
  sessionEmail: string | null;
};

export function toPersisted(input: {
  browser: BrowserState;
  notes: readonly Note[];
  reminders: readonly Reminder[];
  messages: readonly ChatMessage[];
  users: readonly UserRecord[];
  sessionEmail: string | null;
}): PersistedData {
  const saved = savableTabs(input.browser);
  return {
    version: 1,
    tabs: saved.tabs,
    activeId: saved.activeId,
    favorites: input.browser.favorites,
    bookmarks: input.browser.bookmarks,
    history: input.browser.history,
    settings: input.browser.settings,
    blockedCount: input.browser.blockedCount,
    notes: input.notes.slice(0, 200),
    reminders: [...input.reminders],
    messages: input.messages.slice(-80),
    users: input.users.map((user) => ({ email: user.email, salt: user.salt, hash: user.hash, createdAt: user.createdAt })),
    sessionEmail: input.sessionEmail,
  };
}

export function persistedHasSecretField(data: PersistedData): boolean {
  const blob = JSON.stringify(data);
  return /"apiKey"|"api_key"|sk-|BEGIN PRIVATE KEY/i.test(blob);
}

function asSettings(value: unknown): Settings {
  const raw = value && typeof value === 'object' ? (value as Partial<Settings>) : {};
  const wallpaper = typeof raw.wallpaper === 'string' && (raw.wallpaper === 'custom' || isWallpaperId(raw.wallpaper))
    ? raw.wallpaper
    : DEFAULT_SETTINGS.wallpaper;
  return {
    accent: typeof raw.accent === 'string' && /^#[0-9a-f]{3,8}$/i.test(raw.accent) ? raw.accent : DEFAULT_SETTINGS.accent,
    wallpaper,
    customWall: typeof raw.customWall === 'string' ? raw.customWall : '',
    glow: typeof raw.glow === 'boolean' ? raw.glow : DEFAULT_SETTINGS.glow,
    scanlines: typeof raw.scanlines === 'boolean' ? raw.scanlines : DEFAULT_SETTINGS.scanlines,
    adBlock: typeof raw.adBlock === 'boolean' ? raw.adBlock : DEFAULT_SETTINGS.adBlock,
  };
}

export function fromPersisted(raw: unknown): {
  browser: BrowserState;
  notes: Note[];
  reminders: Reminder[];
  messages: ChatMessage[];
  users: UserRecord[];
  sessionEmail: string | null;
} | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<PersistedData>;
  const browser = createBrowserState();
  const tabs = Array.isArray(data.tabs) ? (data.tabs as SavedTab[]) : [];
  const restored = tabs.length ? restoreTabs(tabs, data.activeId ?? null) : { tabs: browser.tabs, activeId: browser.activeId };
  const bookmarks = data.bookmarks && Array.isArray(data.bookmarks.folders) && Array.isArray(data.bookmarks.items)
    ? data.bookmarks
    : emptyBookmarks();
  if (!bookmarks.folders.length) bookmarks.folders.push({ id: 'general', name: 'General' });
  return {
    browser: {
      ...browser,
      tabs: restored.tabs.map((tab) => ({ ...tab, private: false })),
      activeId: restored.activeId,
      favorites: Array.isArray(data.favorites) ? data.favorites.filter((item) => typeof item === 'string') : browser.favorites,
      bookmarks,
      history: Array.isArray(data.history) ? data.history.filter((item) => item && typeof item.url === 'string') : [],
      settings: asSettings(data.settings),
      blockedCount: typeof data.blockedCount === 'number' ? data.blockedCount : 0,
    },
    notes: Array.isArray(data.notes) ? data.notes : [],
    reminders: Array.isArray(data.reminders) ? data.reminders : [],
    messages: Array.isArray(data.messages) ? data.messages : [],
    users: Array.isArray(data.users) ? data.users : [],
    sessionEmail: typeof data.sessionEmail === 'string' ? data.sessionEmail : null,
  };
}
