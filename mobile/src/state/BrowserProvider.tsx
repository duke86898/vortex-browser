import * as SplashScreen from 'expo-splash-screen';
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { loginUser, registerUser, type UserRecord } from '../logic/auth';
import { createBrowserState, MAX_TABS, reduceBrowser, type BrowserAction, type BrowserState } from '../logic/browser';
import { routeHelper } from '../logic/helper/router';
import type { Note } from '../logic/helper/notes';
import type { Reminder } from '../logic/helper/reminders';
import { createId } from '../logic/ids';
import { toPersisted, type ChatMessage } from '../logic/persist';
import { normalizeApiUrl } from '../logic/url';
import { completeChat } from '../services/ai';
import { ensureNotificationPermission, rescheduleReminders } from '../services/notifications';
import { loadAiSettings, saveAiSettings } from '../services/secure';
import { loadSaved, saveSaved } from '../services/storage';

SplashScreen.preventAutoHideAsync().catch(() => {});

export type PanelName = 'mods' | 'bookmarks' | 'helper' | 'history' | 'account' | null;

type AuthOutcome = { ok: true; email: string } | { ok: false; error: string; field?: 'email' | 'password' | 'confirm' };

type BrowserContextValue = {
  ready: boolean;
  browser: BrowserState;
  dispatch: (action: BrowserAction) => void;
  panel: PanelName;
  setPanel: (panel: PanelName) => void;
  messages: ChatMessage[];
  sessionEmail: string | null;
  aiKey: string;
  aiUrl: string;
  aiModel: string;
  helperBusy: boolean;
  authBusy: boolean;
  sendHelper: (text: string) => Promise<void>;
  saveAi: (input: { apiKey: string; apiUrl: string; model: string }) => Promise<string>;
  signup: (email: string, password: string, confirm: string) => Promise<AuthOutcome>;
  login: (email: string, password: string) => Promise<AuthOutcome>;
  logout: () => void;
};

const BrowserContext = createContext<BrowserContextValue | null>(null);

const WELCOME: ChatMessage = {
  id: 'welcome',
  role: 'helper',
  text: 'Hi, I’m the Vortex helper. Say help for reminders, notes, math, conversions, and opening pages. I can’t see private tabs or your screen.',
};

function dueMessage(reminder: Reminder): ChatMessage {
  return {
    id: createId(),
    role: 'helper',
    text: reminder.kind === 'timer' ? `Timer done — ${reminder.label}` : `Reminder — ${reminder.label}`,
  };
}

export function BrowserProvider({ children }: { children: ReactNode }) {
  const [browser, dispatch] = useReducer(reduceBrowser, undefined, createBrowserState);
  const [panel, setPanel] = useState<PanelName>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [sessionEmail, setSessionEmail] = useState<string | null>(null);
  const [aiKey, setAiKey] = useState('');
  const [aiUrl, setAiUrl] = useState('');
  const [aiModel, setAiModel] = useState('');
  const [ready, setReady] = useState(false);
  const [helperBusy, setHelperBusy] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const browserRef = useRef(browser);
  const notesRef = useRef(notes);
  const remindersRef = useRef(reminders);
  const messagesRef = useRef(messages);
  const usersRef = useRef(users);
  const aiRef = useRef({ apiKey: aiKey, apiUrl: aiUrl, model: aiModel });
  browserRef.current = browser;
  notesRef.current = notes;
  remindersRef.current = reminders;
  messagesRef.current = messages;
  usersRef.current = users;
  aiRef.current = { apiKey: aiKey, apiUrl: aiUrl, model: aiModel };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await loadSaved();
        const ai = await loadAiSettings();
        if (cancelled) return;
        if (saved) {
          dispatch({
            type: 'hydrate',
            tabs: saved.browser.tabs,
            activeId: saved.browser.activeId,
            favorites: saved.browser.favorites,
            bookmarks: saved.browser.bookmarks,
            history: saved.browser.history,
            settings: saved.browser.settings,
            blockedCount: saved.browser.blockedCount,
          });
          setNotes(saved.notes);
          const pending = saved.reminders.filter((item) => item.dueAt > Date.now());
          const missed = saved.reminders.filter((item) => item.dueAt <= Date.now());
          setReminders(pending);
          setMessages(saved.messages.length ? saved.messages : [WELCOME]);
          if (missed.length) setMessages((list) => [...list, ...missed.map(dueMessage)]);
          setUsers(saved.users);
          setSessionEmail(saved.sessionEmail);
          void rescheduleReminders(pending);
        }
        setAiKey(ai.apiKey);
        setAiUrl(ai.apiUrl);
        setAiModel(ai.model);
      } catch {
        // Start from defaults if saved data is unreadable.
      } finally {
        if (!cancelled) {
          setReady(true);
          SplashScreen.hideAsync().catch(() => {});
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const handle = setTimeout(() => {
      void saveSaved(toPersisted({ browser, notes, reminders, messages, users, sessionEmail })).catch(() => {});
    }, 300);
    return () => clearTimeout(handle);
  }, [ready, browser, notes, reminders, messages, users, sessionEmail]);

  useEffect(() => {
    const timer = setInterval(() => {
      const due = remindersRef.current.filter((item) => item.dueAt <= Date.now());
      if (!due.length) return;
      setReminders((list) => list.filter((item) => item.dueAt > Date.now()));
      setMessages((list) => [...list, ...due.map(dueMessage)]);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const value = useMemo<BrowserContextValue>(() => {
    return {
      ready,
      browser,
      dispatch,
      panel,
      setPanel,
      messages,
      sessionEmail,
      aiKey,
      aiUrl,
      aiModel,
      helperBusy,
      authBusy,
      async sendHelper(text: string) {
        const trimmed = text.trim();
        if (!trimmed || helperBusy) return;
        const userMessage: ChatMessage = { id: createId(), role: 'user', text: trimmed };
        setMessages((list) => [...list, userMessage]);
        setHelperBusy(true);
        try {
          const reply = await routeHelper(trimmed, {
            now: () => new Date(),
            state: browserRef.current,
            notes: notesRef.current,
            reminders: remindersRef.current,
            messages: messagesRef.current,
            ai: {
              enabled: aiRef.current.apiKey.trim().length > 0,
              answer: (chat) => completeChat({ ...aiRef.current, messages: chat }),
            },
          });
          if (reply.notes) setNotes(reply.notes);
          let extra = '';
          if (reply.reminders) {
            const before = remindersRef.current;
            const added = reply.reminders.some((item) => !before.some((old) => old.id === item.id));
            setReminders(reply.reminders);
            if (added) {
              const allowed = await ensureNotificationPermission();
              if (!allowed) extra = '\n\nNotifications are off, so this only shows while Vortex is open.';
            }
            await rescheduleReminders(reply.reminders);
          }
          if (reply.openUrl) {
            if (browserRef.current.tabs.length >= MAX_TABS) {
              extra += '\n\nClose a tab first. Eight is the limit on a phone.';
            } else {
              dispatch({ type: 'new-tab', private: false, url: reply.openUrl });
            }
          }
          setMessages((list) => [...list, { id: createId(), role: 'helper', text: reply.text + extra }]);
        } catch {
          setMessages((list) => [
            ...list,
            { id: createId(), role: 'helper', text: 'Something went wrong with that. Try `help`.' },
          ]);
        } finally {
          setHelperBusy(false);
        }
      },
      async saveAi(input) {
        if (input.apiUrl.trim() && !normalizeApiUrl(input.apiUrl)) {
          return 'Use an https address. http only works for localhost.';
        }
        try {
          await saveAiSettings(input);
          setAiKey(input.apiKey.trim());
          setAiUrl(input.apiUrl.trim());
          setAiModel(input.model.trim());
          return input.apiKey.trim() ? 'Saved on this phone.' : 'Cleared. Built-in commands still work.';
        } catch {
          return 'Couldn’t save that. Try again.';
        }
      },
      async signup(email, password, confirm) {
        setAuthBusy(true);
        try {
          const result = await registerUser(usersRef.current, email, password, confirm);
          if (result.ok) {
            setUsers(result.users);
            setSessionEmail(result.email);
            return { ok: true, email: result.email };
          }
          return result;
        } finally {
          setAuthBusy(false);
        }
      },
      async login(email, password) {
        setAuthBusy(true);
        try {
          const result = await loginUser(usersRef.current, email, password);
          if (result.ok) {
            setSessionEmail(result.email);
            return { ok: true, email: result.email };
          }
          return result;
        } finally {
          setAuthBusy(false);
        }
      },
      logout() {
        setSessionEmail(null);
      },
    };
  }, [ready, browser, panel, messages, sessionEmail, aiKey, aiUrl, aiModel, helperBusy, authBusy]);

  return <BrowserContext.Provider value={value}>{children}</BrowserContext.Provider>;
}

export function useBrowser(): BrowserContextValue {
  const value = useContext(BrowserContext);
  if (!value) throw new Error('useBrowser must be used inside BrowserProvider');
  return value;
}
