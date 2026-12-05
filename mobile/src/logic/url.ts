const SEARCH = 'https://www.google.com/search?q=';

/**
 * Turn the address bar text into a URL.
 * A phrase becomes a Google search. javascript:, data:, and file: are rejected.
 */
export function resolveAddress(input: string): string | null {
  const text = String(input ?? '').trim();
  if (!text) return null;
  if (/^localhost\b/i.test(text) || /^(\d{1,3}\.){3}\d{1,3}\b/.test(text)) {
    return `http://${text}`;
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(text)) {
    if (/^https?:\/\//i.test(text)) return text;
    return null;
  }
  if (text.includes('.') && !text.includes(' ')) return `https://${text}`;
  return SEARCH + encodeURIComponent(text);
}

export function isWebUrl(url: string | null | undefined): url is string {
  return typeof url === 'string' && /^https?:\/\//i.test(url);
}

export function displayHost(url: string): string {
  try {
    return new URL(resolveAddress(url) ?? url).hostname.replace(/^www\./, '');
  } catch {
    return url.replace(/^https?:\/\/(www\.)?/, '');
  }
}

export function searchUrl(query: string): string {
  return SEARCH + encodeURIComponent(query.trim());
}

/** OpenAI-compatible endpoint. https, or http only on this phone. */
export function normalizeApiUrl(input: string): string | null {
  const text = input.trim() || 'https://api.openai.com/v1/chat/completions';
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol === 'https:') return url.toString();
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol === 'http:' && local) return url.toString();
  return null;
}
