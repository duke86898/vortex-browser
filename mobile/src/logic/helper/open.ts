import { isPrivateLaunchRequest, PRIVATE_LAUNCH_REFUSAL, SCREEN_REFUSAL } from '../privacy';
import { resolveAddress, searchUrl } from '../url';

const SCREEN_APP =
  /^(?:screenshot|screenshots|screencapture|screen capture|snipping tool|snippingtool|greenshot|lightshot|flameshot|cleanshot|cleanshot x|sharex)$/i;

export type OpenPlan = { text: string; url?: string };

export function planOpen(input: string): OpenPlan | null {
  const text = input.trim().replace(/\s+/g, ' ');
  const search = text.match(/^(?:search|google|look up|lookup)\s+(.+)$/i);
  if (search) {
    const query = search[1].trim();
    if (!query) return { text: 'Tell me what to search for.' };
    const url = searchUrl(query);
    return { text: `Opening a search for “${query}” in a new tab.`, url };
  }
  const open = text.match(/^open\s+(.+)$/i);
  if (!open) return null;
  if (isPrivateLaunchRequest(text)) return { text: PRIVATE_LAUNCH_REFUSAL };
  const target = open[1].trim();
  if (SCREEN_APP.test(target)) return { text: SCREEN_REFUSAL };
  if (/^(?:~|\/|[a-z]:\\)/i.test(target)) {
    return { text: 'On a phone I can open a website in a new tab. Try `open https://example.com`.' };
  }
  const url = resolveAddress(target);
  if (!url) return { text: 'I can open http and https links inside Vortex. Try `open https://example.com`.' };
  if (/^https?:\/\//i.test(target) || (target.includes('.') && !target.includes(' '))) {
    return { text: `Opening ${url} in a new tab.`, url };
  }
  return { text: 'I open websites inside Vortex. I can’t launch other apps on your phone.' };
}
