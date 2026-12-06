import './styles.css';
import { activeTab, createBrowserState, reduceBrowser, type BrowserState } from '@vortex/logic/browser';
import { addBookmark, addFolder, deleteBookmark, deleteFolder, moveBookmark, searchBookmarks } from '@vortex/logic/bookmarks';
import type { Note } from '@vortex/logic/helper/notes';
import type { Reminder } from '@vortex/logic/helper/reminders';
import { createId } from '@vortex/logic/ids';
import type { ChatMessage } from '@vortex/logic/persist';
import { COLORS, PRESETS, WALLPAPERS, type WallpaperId } from '@vortex/logic/themes';
import { displayHost, isWebUrl } from '@vortex/logic/url';
import { completeChat } from '@vortex/services/ai';
import { dueText, splitDue } from './logic/due';
import { askHelper, enterPrivate, externalLaunch, leavePrivate, recordHelperOpen, recordTypedVisit, type ExternalLaunch } from './logic/launch';
import { AI_KEY, DATA_KEY, decodeAi, decodeVault, encodeAi, encodeVault, type AiSettings } from './logic/vault';
import { wallpaperCss } from './logic/wallpaper';

const WELCOME = 'Hi. Say help for reminders, notes, math, conversions, and opening a site. I can’t see private browsing or your screen. Timers work while this page is open. Websites open in Safari.';

let browser: BrowserState = createBrowserState();
let notes: Note[] = [];
let reminders: Reminder[] = [];
let messages: ChatMessage[] = [];
let ai: AiSettings = decodeAi(null);
let helperBusy = false;
let messageList: HTMLDivElement | null = null;

let stage: HTMLElement;
let scan: HTMLElement;
let lede: HTMLElement;
let fallback: HTMLElement;
let starRow: HTMLElement;
let favs: HTMLElement;
let clockEl: HTMLElement;
let privateBtn: HTMLButtonElement;
let sheet: HTMLElement;
let panelBody: HTMLElement;
let banner: HTMLElement;
let bannerTimer = 0;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = document.createElement('button');
  node.type = 'button';
  node.className = className;
  node.textContent = label;
  node.addEventListener('click', onClick);
  return node;
}

function normalUrl(): string | null {
  const tab = [...browser.tabs].reverse().find((item) => !item.private && isWebUrl(item.currentUrl));
  return tab && isWebUrl(tab.currentUrl) ? tab.currentUrl : null;
}

function persist() {
  try {
    localStorage.setItem(DATA_KEY, encodeVault({ browser, notes, reminders, messages }));
  } catch {
    // Storage is full, or a note contained something we refuse to write. The page still works.
  }
}

function persistAi() {
  try {
    localStorage.setItem(AI_KEY, encodeAi(ai));
  } catch {
    showBanner('Could not save the API key in this browser.');
  }
}

function showBanner(text: string) {
  banner.hidden = false;
  banner.textContent = text;
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    banner.hidden = true;
  }, 4500);
}

function openOutside(launch: ExternalLaunch) {
  const anchor = document.createElement('a');
  anchor.href = launch.url;
  anchor.target = launch.target;
  anchor.rel = launch.rel;
  anchor.referrerPolicy = 'no-referrer';
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  fallback.replaceChildren();
  const link = document.createElement('a');
  link.href = launch.url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'Tap here if Safari did not open';
  fallback.append(link);
}

function paintFavs() {
  favs.replaceChildren();
  for (const url of browser.favorites) {
    const host = displayHost(url);
    const tile = el('div', 'tile');
    const open = button(host, 'tile-open', () => {
      const result = recordTypedVisit(browser, url, activeTab(browser).private, Date.now());
      if (!result.launch) {
        showBanner(result.error || 'Could not open that.');
        return;
      }
      browser = result.state;
      persist();
      paint();
      openOutside(result.launch);
    });
    open.replaceChildren(el('span', 'mark', host.slice(0, 1).toUpperCase()), el('span', 'label', host));
    const remove = button('×', 'x', () => {
      browser = reduceBrowser(browser, { type: 'toggle-favorite', url });
      persist();
      paint();
    });
    remove.setAttribute('aria-label', `Remove ${host}`);
    tile.append(open, remove);
    favs.append(tile);
  }
}

function paintStar() {
  starRow.replaceChildren();
  if (activeTab(browser).private) return;
  const current = normalUrl();
  if (!current) return;
  const saved = browser.favorites.includes(current);
  starRow.append(button(saved ? `★ Saved ${displayHost(current)}` : `★ Save ${displayHost(current)}`, 'ghost', () => {
    browser = reduceBrowser(browser, { type: 'toggle-favorite', url: current });
    persist();
    paint();
  }));
}

function paint() {
  const { settings } = browser;
  const privateMode = activeTab(browser).private;
  document.documentElement.style.setProperty('--accent', settings.accent);
  document.body.classList.toggle('glow', settings.glow);
  document.body.classList.toggle('private', privateMode);
  stage.style.background = wallpaperCss(settings);
  scan.classList.toggle('on', settings.scanlines);
  lede.textContent = privateMode
    ? 'Private is on. Vortex won’t save this search, and the helper can’t see it. Safari may still keep the page in its own history.'
    : 'Search or open a site. It opens in Safari, in a new tab.';
  privateBtn.textContent = privateMode ? 'Private on' : 'Private';
  privateBtn.setAttribute('aria-pressed', privateMode ? 'true' : 'false');
  paintStar();
  paintFavs();
}

function closePanel() {
  sheet.hidden = true;
  messageList = null;
  panelBody.replaceChildren();
}

function bookmarksPanel(): HTMLElement {
  const root = el('div', 'stack');
  const hint = el('p', 'hint');
  const query = document.createElement('input');
  query.placeholder = 'Search bookmarks';
  query.autocomplete = 'off';
  const list = el('div', 'list');
  const name = document.createElement('input');
  name.placeholder = 'Name';
  const url = document.createElement('input');
  url.placeholder = 'Website';
  url.autocapitalize = 'off';
  url.setAttribute('autocorrect', 'off');
  const folderSelect = document.createElement('select');
  folderSelect.setAttribute('aria-label', 'Folder');
  const folderName = document.createElement('input');
  folderName.placeholder = 'New folder name';

  if (!activeTab(browser).private) {
    const current = normalUrl();
    if (current) {
      url.value = current;
      name.value = displayHost(current);
    }
  }
  for (const folder of browser.bookmarks.folders) {
    const option = document.createElement('option');
    option.value = folder.id;
    option.textContent = folder.name;
    folderSelect.append(option);
  }

  function renderList() {
    list.replaceChildren();
    const q = query.value;
    let shown = 0;
    for (const folder of browser.bookmarks.folders) {
      const items = searchBookmarks(browser.bookmarks, q, folder.id);
      if (q.trim() && items.length === 0) continue;
      shown += 1;
      const block = el('section', 'folder');
      const titleRow = el('div', 'row');
      titleRow.append(el('h3', 'folder-name', folder.name));
      titleRow.append(button('Delete folder', 'ghost', () => {
        const result = deleteFolder(browser.bookmarks, folder.id);
        if (result.error) {
          hint.textContent = result.error;
          return;
        }
        browser = reduceBrowser(browser, { type: 'set-bookmarks', bookmarks: result.store });
        persist();
        hint.textContent = 'Folder deleted.';
        renderList();
      }));
      block.append(titleRow);
      for (const item of items) {
        const row = el('div', 'item');
        const open = button(item.name, 'linkish', () => {
          const result = recordTypedVisit(browser, item.url, activeTab(browser).private, Date.now());
          if (!result.launch) {
            hint.textContent = result.error || 'Could not open that.';
            return;
          }
          browser = result.state;
          persist();
          paint();
          openOutside(result.launch);
          closePanel();
        });
        const select = document.createElement('select');
        select.setAttribute('aria-label', `Move ${item.name}`);
        for (const choice of browser.bookmarks.folders) {
          const option = document.createElement('option');
          option.value = choice.id;
          option.textContent = choice.name;
          if (choice.id === item.folderId) option.selected = true;
          select.append(option);
        }
        select.addEventListener('change', () => {
          browser = reduceBrowser(browser, { type: 'set-bookmarks', bookmarks: moveBookmark(browser.bookmarks, item.id, select.value) });
          persist();
          renderList();
        });
        row.append(open, select, button('Delete', 'ghost', () => {
          browser = reduceBrowser(browser, { type: 'set-bookmarks', bookmarks: deleteBookmark(browser.bookmarks, item.id) });
          persist();
          renderList();
        }));
        block.append(row);
      }
      list.append(block);
    }
    if (shown === 0) list.append(el('p', 'hint', q.trim() ? 'No matches.' : 'No bookmarks yet.'));
  }

  query.addEventListener('input', () => renderList());
  root.append(
    query,
    el('p', 'hint', 'Folders stay on this phone. Opening a bookmark launches Safari.'),
    name,
    url,
    folderSelect,
    button('Add bookmark', 'accent', () => {
      const result = addBookmark(browser.bookmarks, { name: name.value, url: url.value, folderId: folderSelect.value });
      if (result.error) {
        hint.textContent = result.error;
        return;
      }
      browser = reduceBrowser(browser, { type: 'set-bookmarks', bookmarks: result.store });
      persist();
      hint.textContent = 'Bookmark saved.';
      name.value = '';
      url.value = '';
      renderList();
    }),
    hint,
    el('h3', 'section', 'Folders'),
    folderName,
    button('Add folder', 'ghost', () => {
      const result = addFolder(browser.bookmarks, folderName.value);
      if (result.error) {
        hint.textContent = result.error;
        return;
      }
      browser = reduceBrowser(browser, { type: 'set-bookmarks', bookmarks: result.store });
      persist();
      folderName.value = '';
      const added = result.store.folders[result.store.folders.length - 1];
      if (added) {
        const option = document.createElement('option');
        option.value = added.id;
        option.textContent = added.name;
        option.selected = true;
        folderSelect.append(option);
      }
      hint.textContent = 'Folder added.';
      renderList();
    }),
    list,
  );
  renderList();
  return root;
}

function historyPanel(): HTMLElement {
  const root = el('div', 'stack');
  const list = el('div', 'list');
  function render() {
    list.replaceChildren();
    if (browser.history.length === 0) {
      list.append(el('p', 'hint', 'No history yet. Private visits are not saved.'));
      return;
    }
    for (const entry of browser.history) {
      const row = el('div', 'item');
      const meta = el('div', 'meta');
      meta.append(button(entry.title || entry.url, 'linkish', () => {
        const launch = externalLaunch(entry.url);
        if (!launch) return;
        openOutside(launch);
        closePanel();
      }), el('p', 'url', entry.url));
      row.append(meta, button('Delete', 'ghost', () => {
        browser = reduceBrowser(browser, { type: 'remove-history', id: entry.id });
        persist();
        render();
      }));
      list.append(row);
    }
  }
  root.append(
    el('p', 'hint', 'Private visits are never added here.'),
    button('Clear history', 'ghost', () => {
      if (!window.confirm('Clear history saved in Vortex on this phone?')) return;
      browser = reduceBrowser(browser, { type: 'clear-history' });
      persist();
      render();
    }),
    list,
  );
  render();
  return root;
}

function modsPanel(): HTMLElement {
  const root = el('div', 'stack');
  root.append(el('h3', 'section', 'Theme presets'));
  const presets = el('div', 'wrap');
  for (const preset of PRESETS) {
    const node = button(preset.name, 'preset', () => {
      browser = reduceBrowser(browser, { type: 'patch-settings', settings: { accent: preset.accent, wallpaper: preset.wallpaper } });
      persist();
      paint();
      openPanel('mods');
    });
    node.style.borderLeftColor = preset.accent;
    presets.append(node);
  }
  root.append(presets, el('h3', 'section', 'Accent color'));
  const swatches = el('div', 'wrap');
  for (const color of COLORS) {
    const node = button('', 'swatch', () => {
      browser = reduceBrowser(browser, { type: 'patch-settings', settings: { accent: color } });
      persist();
      paint();
      openPanel('mods');
    });
    node.style.background = color;
    node.setAttribute('aria-label', color);
    if (browser.settings.accent.toLowerCase() === color.toLowerCase()) node.classList.add('on');
    swatches.append(node);
  }
  root.append(swatches, el('h3', 'section', 'Wallpaper'));
  for (const id of Object.keys(WALLPAPERS) as WallpaperId[]) {
    const node = button(WALLPAPERS[id].name, 'wall', () => {
      browser = reduceBrowser(browser, { type: 'patch-settings', settings: { wallpaper: id } });
      persist();
      paint();
      openPanel('mods');
    });
    if (browser.settings.wallpaper === id) node.classList.add('on');
    root.append(node);
  }
  const custom = document.createElement('input');
  custom.placeholder = 'Image web address for a custom wallpaper';
  custom.value = browser.settings.customWall;
  custom.autocapitalize = 'off';
  custom.setAttribute('autocorrect', 'off');
  custom.addEventListener('change', () => {
    browser = reduceBrowser(browser, { type: 'patch-settings', settings: { wallpaper: 'custom', customWall: custom.value.trim() } });
    persist();
    paint();
  });
  root.append(custom);
  root.append(toggleRow('Neon glow', browser.settings.glow, (glow) => {
    browser = reduceBrowser(browser, { type: 'patch-settings', settings: { glow } });
    persist();
    paint();
  }));
  root.append(toggleRow('Retro scanlines', browser.settings.scanlines, (scanlines) => {
    browser = reduceBrowser(browser, { type: 'patch-settings', settings: { scanlines } });
    persist();
    paint();
  }));
  root.append(el('p', 'hint', 'Websites open in Safari, so this page can’t block ads on them. Ad blocking stays on the Mac and Android apps.'));
  return root;
}

function toggleRow(label: string, on: boolean, change: (value: boolean) => void): HTMLElement {
  const row = el('label', 'toggle');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = on;
  input.addEventListener('change', () => change(input.checked));
  row.append(el('span', undefined, label), input);
  return row;
}

function renderMessages() {
  if (!messageList) return;
  messageList.replaceChildren();
  for (const message of messages) {
    messageList.append(el('div', `bubble ${message.role}`, message.text));
  }
  messageList.scrollTop = messageList.scrollHeight;
}

async function sendHelper(text: string) {
  const trimmed = text.trim();
  if (!trimmed || helperBusy) return;
  helperBusy = true;
  messages = [...messages, { id: createId(), role: 'user', text: trimmed }];
  renderMessages();
  if (/timer|remind/i.test(trimmed) && typeof Notification !== 'undefined' && Notification.permission === 'default') {
    void Notification.requestPermission().catch(() => undefined);
  }
  try {
    const reply = await askHelper(trimmed, {
      now: () => new Date(),
      state: browser,
      notes,
      reminders,
      messages: messages.slice(0, -1).map((message) => ({ role: message.role, text: message.text })),
      ai: {
        enabled: ai.apiKey.trim().length > 0,
        answer: (chat) => completeChat({ apiKey: ai.apiKey, apiUrl: ai.apiUrl, model: ai.model, messages: chat }),
      },
    });
    if (reply.notes) notes = reply.notes;
    if (reply.reminders) reminders = reply.reminders;
    messages = [...messages, { id: createId(), role: 'helper', text: reply.text }];
    if (reply.openUrl) {
      browser = recordHelperOpen(browser, reply.openUrl, Date.now());
      const launch = externalLaunch(reply.openUrl);
      if (launch) openOutside(launch);
    }
  } catch {
    messages = [...messages, { id: createId(), role: 'helper', text: 'Something went wrong. Try help.' }];
  } finally {
    helperBusy = false;
    persist();
    renderMessages();
    paint();
  }
}

function helperPanel(): HTMLElement {
  const root = el('div', 'helper');
  messageList = el('div', 'messages');
  const input = document.createElement('textarea');
  input.rows = 2;
  input.placeholder = 'Ask me, or say help';
  const form = el('form', 'composer');
  form.append(input, button('Send', 'accent', () => {
    const value = input.value;
    input.value = '';
    void sendHelper(value);
  }));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = input.value;
    input.value = '';
    void sendHelper(value);
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  const keyBox = el('div', 'stack');
  keyBox.hidden = true;
  const key = document.createElement('input');
  key.type = 'password';
  key.autocomplete = 'off';
  key.placeholder = 'API key';
  key.value = ai.apiKey;
  const url = document.createElement('input');
  url.placeholder = 'https://api.openai.com/v1/chat/completions';
  url.autocapitalize = 'off';
  url.value = ai.apiUrl;
  const model = document.createElement('input');
  model.placeholder = 'Model, like gpt-4o-mini';
  model.value = ai.model;
  const status = el('p', 'hint');
  keyBox.append(
    el('p', 'hint', 'Optional. The key stays in this browser’s local storage and is never saved in the GitHub project.'),
    key,
    url,
    model,
    button('Save key', 'accent', () => {
      ai = {
        apiKey: key.value,
        apiUrl: url.value.trim() || 'https://api.openai.com/v1/chat/completions',
        model: model.value.trim() || 'gpt-4o-mini',
      };
      persistAi();
      status.textContent = ai.apiKey.trim() ? 'Saved on this phone only.' : 'Key cleared. Built-in commands still work.';
    }),
    status,
  );
  const toggleKey = button('AI key (optional)', 'ghost', () => {
    keyBox.hidden = !keyBox.hidden;
    toggleKey.textContent = keyBox.hidden ? 'AI key (optional)' : 'Hide AI key';
  });
  root.append(
    el('p', 'hint', 'I can’t see private browsing or your screen. That can’t be turned off. Timers ring while this page is open.'),
    messageList,
    form,
    toggleKey,
    keyBox,
  );
  renderMessages();
  return root;
}

function openPanel(name: 'bookmarks' | 'history' | 'mods' | 'helper') {
  messageList = null;
  panelBody.replaceChildren();
  sheet.hidden = false;
  const titles = { bookmarks: 'BOOKMARKS', history: 'HISTORY', mods: 'VORTEX MODS', helper: 'HELPER' };
  const head = el('div', 'panel-head');
  head.append(el('h2', 'panel-title', titles[name]), button('Close', 'ghost', closePanel));
  panelBody.append(head);
  if (name === 'bookmarks') panelBody.append(bookmarksPanel());
  else if (name === 'history') panelBody.append(historyPanel());
  else if (name === 'mods') panelBody.append(modsPanel());
  else panelBody.append(helperPanel());
}

function tickClock() {
  clockEl.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function tickReminders() {
  const split = splitDue(reminders, Date.now());
  if (split.due.length === 0) return;
  reminders = split.pending;
  for (const item of split.due) {
    const text = dueText(item);
    messages = [...messages, { id: createId(), role: 'helper', text }];
    showBanner(text);
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try { new Notification('Vortex', { body: text }); } catch { /* this browser may block notifications */ }
    }
  }
  persist();
  renderMessages();
}

function load() {
  try {
    ai = decodeAi(localStorage.getItem(AI_KEY));
    const saved = decodeVault(localStorage.getItem(DATA_KEY));
    if (!saved) {
      messages = [{ id: 'welcome', role: 'helper', text: WELCOME }];
      return;
    }
    browser = saved.browser;
    notes = saved.notes;
    const split = splitDue(saved.reminders, Date.now());
    reminders = split.pending;
    messages = saved.messages.length ? saved.messages : [{ id: 'welcome', role: 'helper', text: WELCOME }];
    if (split.due.length) {
      messages = [...messages, ...split.due.map((item) => ({ id: createId(), role: 'helper' as const, text: dueText(item) }))];
      persist();
    }
  } catch {
    browser = createBrowserState();
    notes = [];
    reminders = [];
    messages = [{ id: 'welcome', role: 'helper', text: WELCOME }];
    ai = decodeAi(null);
  }
}

function mount() {
  const app = document.querySelector('#app');
  if (!app) return;
  const hint = el('p', 'install', 'On iPhone, tap Share, then Add to Home Screen. Vortex opens full screen, without the App Store.');
  const standalone = window.matchMedia('(display-mode: standalone)').matches
    || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) hint.hidden = true;
  clockEl = el('div', 'clock');
  lede = el('p', 'lede');
  fallback = el('p', 'fallback');
  starRow = el('div', 'star');
  favs = el('div', 'favs');
  scan = el('div', 'scan');
  stage = el('main', 'stage');

  const form = el('form', 'search');
  const label = el('label', 'sr', 'Search or type a website');
  label.htmlFor = 'q';
  const input = document.createElement('input');
  input.id = 'q';
  input.placeholder = 'Search or type a website';
  input.autocomplete = 'off';
  input.autocapitalize = 'off';
  input.setAttribute('autocorrect', 'off');
  input.spellcheck = false;
  input.enterKeyHint = 'go';
  const go = document.createElement('button');
  go.type = 'submit';
  go.textContent = 'Go';
  form.append(label, input, go);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = recordTypedVisit(browser, input.value, activeTab(browser).private, Date.now());
    if (!result.launch) {
      showBanner(result.error || 'Check that address.');
      return;
    }
    browser = result.state;
    input.value = '';
    persist();
    paint();
    openOutside(result.launch);
  });

  stage.append(
    scan,
    hint,
    clockEl,
    el('h1', 'logo', 'VORTEX'),
    lede,
    form,
    el('p', 'safari', 'Most websites refuse to load inside another page, so Vortex opens them in Safari. Favorites, bookmarks, history, and the helper stay here.'),
    fallback,
    starRow,
    favs,
  );

  privateBtn = button('Private', 'dock-btn', () => {
    browser = activeTab(browser).private ? leavePrivate(browser) : enterPrivate(browser);
    persist();
    paint();
  });
  const dock = el('nav', 'dock');
  dock.setAttribute('aria-label', 'Vortex');
  dock.append(
    button('Bookmarks', 'dock-btn', () => openPanel('bookmarks')),
    button('History', 'dock-btn', () => openPanel('history')),
    privateBtn,
    button('Mods', 'dock-btn', () => openPanel('mods')),
    button('Helper', 'dock-btn', () => openPanel('helper')),
  );

  sheet = el('div', 'sheet');
  sheet.hidden = true;
  panelBody = el('div', 'panel');
  sheet.append(panelBody);
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) closePanel();
  });
  banner = el('div', 'banner');
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  app.append(stage, dock, sheet, banner);
  paint();
  tickClock();
}

load();
mount();
window.setInterval(tickClock, 10000);
window.setInterval(tickReminders, 1000);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined);
}
