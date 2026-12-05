export const WALLPAPERS = {
  neon: { name: 'Neon Grid', colors: ['#3a0018', '#0b0b10'] as const },
  synth: { name: 'Synthwave Sunset', colors: ['#1a0033', '#4b0f6b', '#ff2e88', '#ffb347'] as const },
  space: { name: 'Deep Space', colors: ['#1b2a4a', '#05060a'] as const },
  matrix: { name: 'Matrix Rain', colors: ['#043004', '#000000'] as const },
  lava: { name: 'Lava Flow', colors: ['#ff4d00', '#1a0505', '#ff0055'] as const },
  plain: { name: 'Plain Dark', colors: ['#121212', '#1a1a1a'] as const },
} as const;

export type WallpaperId = keyof typeof WALLPAPERS;

export const PRESETS: { name: string; accent: string; wallpaper: WallpaperId }[] = [
  { name: 'GX Red', accent: '#fa1e4e', wallpaper: 'neon' },
  { name: 'Cyber Cyan', accent: '#00e5ff', wallpaper: 'space' },
  { name: 'Toxic Green', accent: '#39ff14', wallpaper: 'matrix' },
  { name: 'Purple Haze', accent: '#b026ff', wallpaper: 'synth' },
  { name: 'Ember', accent: '#ff9500', wallpaper: 'lava' },
];

export const COLORS = ['#fa1e4e', '#00e5ff', '#39ff14', '#b026ff', '#ff9500', '#ff4fd8', '#ffe600'];

export type Settings = {
  accent: string;
  wallpaper: WallpaperId | 'custom';
  customWall: string;
  glow: boolean;
  scanlines: boolean;
  adBlock: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  accent: '#fa1e4e',
  wallpaper: 'neon',
  customWall: '',
  glow: true,
  scanlines: false,
  adBlock: true,
};

export function wallpaperColors(settings: Settings): readonly [string, string, ...string[]] {
  if (settings.wallpaper === 'custom') return WALLPAPERS.neon.colors;
  return WALLPAPERS[settings.wallpaper].colors;
}

export function isWallpaperId(value: string): value is WallpaperId {
  return Object.prototype.hasOwnProperty.call(WALLPAPERS, value);
}
