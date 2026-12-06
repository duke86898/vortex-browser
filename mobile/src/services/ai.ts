import type { ChatTurn } from '../logic/privacy';
import { normalizeApiUrl } from '../logic/url';

export async function completeChat(options: {
  apiKey: string;
  apiUrl: string;
  model: string;
  messages: ChatTurn[];
}): Promise<string> {
  const url = normalizeApiUrl(options.apiUrl);
  if (!url) throw new Error('the API address must start with https');
  const key = options.apiKey.trim();
  if (!key) throw new Error('no API key');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: options.model.trim() || 'gpt-4o-mini',
        messages: options.messages,
      }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content;
    if (typeof text !== 'string' || !text.trim()) throw new Error('empty reply');
    return text.trim();
  } finally {
    clearTimeout(timer);
  }
}
