import { describe, expect, it } from 'vitest';
import { displayHost, normalizeApiUrl, resolveAddress, searchUrl } from '../src/logic/url';

describe('resolveAddress', () => {
  it('keeps http and https addresses', () => {
    expect(resolveAddress('https://example.com/path')).toBe('https://example.com/path');
    expect(resolveAddress('  http://example.com  ')).toBe('http://example.com');
  });

  it('adds https to a bare host', () => {
    expect(resolveAddress('youtube.com')).toBe('https://youtube.com');
    expect(resolveAddress('news.example.co.uk/story')).toBe('https://news.example.co.uk/story');
  });

  it('searches when the text is a phrase', () => {
    expect(resolveAddress('cats in hats')).toBe(searchUrl('cats in hats'));
  });

  it('uses http for localhost and IP addresses', () => {
    expect(resolveAddress('localhost:3000')).toBe('http://localhost:3000');
    expect(resolveAddress('127.0.0.1:8080')).toBe('http://127.0.0.1:8080');
  });

  it('rejects script and data URLs', () => {
    expect(resolveAddress('javascript:alert(1)')).toBeNull();
    expect(resolveAddress('data:text/html,hi')).toBeNull();
    expect(resolveAddress('file:///etc/passwd')).toBeNull();
    expect(resolveAddress('   ')).toBeNull();
  });

  it('shows a short host for favorites', () => {
    expect(displayHost('https://www.youtube.com/feed')).toBe('youtube.com');
  });
});

describe('normalizeApiUrl', () => {
  it('allows https and local http', () => {
    expect(normalizeApiUrl('')).toBe('https://api.openai.com/v1/chat/completions');
    expect(normalizeApiUrl('https://example.com/v1/chat/completions')).toBe('https://example.com/v1/chat/completions');
    expect(normalizeApiUrl('http://localhost:11434/v1/chat/completions')).toBe('http://localhost:11434/v1/chat/completions');
  });

  it('rejects plain http to the public internet', () => {
    expect(normalizeApiUrl('http://example.com/v1/chat/completions')).toBeNull();
    expect(normalizeApiUrl('not a url')).toBeNull();
  });
});
