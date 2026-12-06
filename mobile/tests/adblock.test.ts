import { describe, expect, it } from 'vitest';
import { blockingScript, isAdUrl, parseBlockMessage, shouldBlockRequest } from '../src/logic/adblock';

describe('ad blocking', () => {
  it('matches ad hosts and their subdomains', () => {
    expect(isAdUrl('https://doubleclick.net/ad')).toBe(true);
    expect(isAdUrl('https://pagead2.googlesyndication.com/pagead/js')).toBe(true);
    expect(isAdUrl('https://example.com/doubleclick.net')).toBe(false);
    expect(isAdUrl('https://notdoubleclick.net/ad')).toBe(false);
    expect(isAdUrl('https://doubleclick.net.evil.com/ad')).toBe(false);
    expect(isAdUrl('not a url')).toBe(false);
    expect(shouldBlockRequest('https://taboola.com/x', true)).toBe(true);
    expect(shouldBlockRequest('https://taboola.com/x', false)).toBe(false);
  });

  it('injects a blocker that does not read the page back to the app', () => {
    const script = blockingScript();
    expect(script).toContain('doubleclick.net');
    expect(script).not.toMatch(/innerText|innerHTML|document\.title|document\.cookie|localStorage/);
    expect(script).not.toContain('location');
    expect(parseBlockMessage('{"type":"vortex-blocked"}')).toBe(true);
    expect(parseBlockMessage('{"type":"vortex-blocked","url":"https://secret.example"}')).toBe(false);
    expect(parseBlockMessage('{"type":"page","html":"<p>secret</p>"}')).toBe(false);
  });
});
