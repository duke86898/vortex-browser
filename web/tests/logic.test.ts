import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { createBrowserState, helperObservation } from '@vortex/logic/browser';
import type { ChatTurn } from '@vortex/logic/privacy';
import { dueText, splitDue } from '../src/logic/due';
import { askHelper, enterPrivate, externalLaunch, leavePrivate, recordHelperOpen, recordTypedVisit } from '../src/logic/launch';
import { AI_KEY, DATA_KEY, decodeAi, encodeAi, encodeVault } from '../src/logic/vault';
import { safeImageUrl, wallpaperCss } from '../src/logic/wallpaper';
import { DEFAULT_SETTINGS } from '@vortex/logic/themes';

const here = path.dirname(fileURLToPath(import.meta.url));

describe('opening sites', () => {
  it('opens a normal search in a new browser tab and saves history', () => {
    const result = recordTypedVisit(createBrowserState(), 'vortex browser', false, 20);
    expect(result.launch).toEqual({
      url: 'https://www.google.com/search?q=vortex%20browser',
      target: '_blank',
      rel: 'noopener noreferrer',
    });
    expect(result.launch?.target).not.toBe('iframe');
    expect(result.state.history.map((entry) => entry.url)).toContain(result.launch?.url);
  });

  it('keeps a private search out of history, saved data, and the helper', async () => {
    let state = enterPrivate(createBrowserState());
    const result = recordTypedVisit(state, 'secret recipe', true, 30);
    state = result.state;
    expect(result.launch?.url).toContain('secret');
    expect(result.state.history.some((entry) => entry.url.includes('secret'))).toBe(false);
    expect(JSON.stringify(helperObservation(state)).toLowerCase()).not.toContain('secret');
    expect(encodeVault({ browser: state, notes: [], reminders: [], messages: [] }).toLowerCase()).not.toContain('secret');

    const answer = vi.fn(async (chat: ChatTurn[]) => chat.map((message) => message.content).join('\n'));
    const reply = await askHelper('tell me a short joke', {
      now: () => new Date('2026-06-01T15:00:00Z'),
      state,
      notes: [],
      reminders: [],
      messages: [],
      ai: { enabled: true, answer },
    });
    expect(reply.text.toLowerCase()).not.toContain('secret');
    expect(JSON.stringify(answer.mock.calls).toLowerCase()).not.toContain('secret');

    state = leavePrivate(state);
    expect(JSON.stringify(state).toLowerCase()).not.toContain('secret');
  });

  it('lets the helper open a normal site without revealing a private one', () => {
    let state = recordTypedVisit(createBrowserState(), 'secret recipe', true, 1).state;
    state = recordHelperOpen(state, 'https://example.com', 2);
    const seen = JSON.stringify(helperObservation(state));
    expect(seen).toContain('https://example.com');
    expect(seen.toLowerCase()).not.toContain('secret');
    expect(state.history.some((entry) => entry.url === 'https://example.com')).toBe(true);
    expect(state.history.some((entry) => entry.url.includes('secret'))).toBe(false);
  });

  it('rejects script addresses', () => {
    const result = recordTypedVisit(createBrowserState(), 'javascript:alert(1)', false, 1);
    expect(result.launch).toBeNull();
    expect(externalLaunch('javascript:alert(1)')).toBeNull();
  });
});

describe('saved data', () => {
  it('stores the API key apart from browser data', () => {
    const key = 'sk-test-key-not-real';
    const vault = encodeVault({ browser: createBrowserState(), notes: [], reminders: [], messages: [] });
    const ai = encodeAi({ apiKey: key, apiUrl: 'https://api.openai.com/v1/chat/completions', model: 'gpt-4o-mini' });
    expect(DATA_KEY).not.toBe(AI_KEY);
    expect(vault).not.toContain(key);
    expect(vault).not.toContain('apiKey');
    expect(decodeAi(ai).apiKey).toBe(key);
  });
});

describe('themes and timers', () => {
  it('builds the GX wallpapers and refuses a broken image address', () => {
    expect(wallpaperCss({ ...DEFAULT_SETTINGS, wallpaper: 'neon', accent: '#fa1e4e' })).toContain('rgba(250,30,78,0.45)');
    expect(wallpaperCss({ ...DEFAULT_SETTINGS, wallpaper: 'matrix' })).toContain('rgba(57,255,20,0.09)');
    const custom = wallpaperCss({ ...DEFAULT_SETTINGS, wallpaper: 'custom', customWall: 'https://example.com/bg.png' });
    expect(custom).toContain('url("https://example.com/bg.png")');
    expect(safeImageUrl('https://evil.test/x.png");background:url(https://bad)')).toBeNull();
  });

  it('rings a timer only once it is due', () => {
    const reminder = { id: 'abc', kind: 'timer' as const, label: 'Tea', dueAt: 100 };
    expect(splitDue([reminder], 99).due).toEqual([]);
    expect(splitDue([reminder], 100).due).toEqual([reminder]);
    expect(dueText(reminder)).toBe('Timer done — Tea');
  });
});

describe('no screen capture', () => {
  it('does not reference screen-capture APIs', () => {
    const root = path.resolve(here, '../src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const full = path.join(dir, name);
        if (statSync(full).isDirectory()) walk(full);
        else files.push(full);
      }
    };
    walk(root);
    const forbidden = ['getDisplayMedia', 'captureStream', 'html2canvas', 'takeSnapshot'];
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const token of forbidden) {
        if (text.includes(token)) hits.push(`${path.relative(root, file)} contains ${token}`);
      }
    }
    expect(hits).toEqual([]);
  });
});
