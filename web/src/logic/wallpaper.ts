import type { Settings } from '@vortex/logic/themes';

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const text = hex.trim().replace(/^#/, '');
  const full = text.length === 3 ? text.split('').map((char) => char + char).join('') : text;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return {
    r: Number.parseInt(full.slice(0, 2), 16),
    g: Number.parseInt(full.slice(2, 4), 16),
    b: Number.parseInt(full.slice(4, 6), 16),
  };
}

/** https image address safe to drop into a CSS url(). Rejects quotes and other breakout characters. */
export function safeImageUrl(input: string): string | null {
  const text = input.trim();
  if (!/^https?:\/\//i.test(text)) return null;
  if (/["'()\\<>\s]/.test(text)) return null;
  try {
    const url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Same GX wallpapers as the desktop app. */
export function wallpaperCss(settings: Settings): string {
  if (settings.wallpaper === 'custom') {
    const safe = safeImageUrl(settings.customWall);
    if (safe) return `url("${safe}") center/cover no-repeat, #121212`;
  }
  const accent = hexToRgb(settings.accent) ?? { r: 250, g: 30, b: 78 };
  const grid = `rgba(${accent.r},${accent.g},${accent.b},0.45)`;
  switch (settings.wallpaper) {
    case 'synth':
      return 'linear-gradient(180deg, #1a0033 0%, #4b0f6b 45%, #ff2e88 75%, #ffb347 100%)';
    case 'space':
      return 'radial-gradient(rgba(255,255,255,0.8) 1px, transparent 1px) 0 0/50px 50px, radial-gradient(rgba(255,255,255,0.5) 1px, transparent 1px) 25px 25px/70px 70px, radial-gradient(ellipse at top, #1b2a4a, #05060a)';
    case 'matrix':
      return 'repeating-linear-gradient(90deg, rgba(57,255,20,0.09) 0 2px, transparent 2px 18px), linear-gradient(#000, #021a02)';
    case 'lava':
      return 'radial-gradient(circle at 20% 30%, #ff4d00 0, transparent 40%), radial-gradient(circle at 80% 70%, #ff0055 0, transparent 45%), #1a0505';
    case 'plain':
      return '#121212';
    case 'neon':
    default:
      return `linear-gradient(transparent 96%, ${grid} 96%) 0 0/40px 40px, linear-gradient(90deg, transparent 96%, ${grid} 96%) 0 0/40px 40px, radial-gradient(circle at 50% 120%, #3a0018, #0b0b10 70%)`;
  }
}
