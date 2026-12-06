import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '..');

function filesUnder(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.expo' || name === 'dist' || name === 'web-build') continue;
    const full = path.join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...filesUnder(full));
    else if (/\.(ts|tsx|js|jsx|mjs|cjs|json|md)$/.test(name)) out.push(full);
  }
  return out;
}

describe('architecture', () => {
  it('does not reference screen-capture APIs', () => {
    const forbidden = [
      ['expo-screen', 'capture'].join('-'),
      ['react-native-view', 'shot'].join('-'),
      'getDisplayMedia',
      'captureScreen',
      'takeSnapshot',
      ['expo-', 'camera'].join(''),
      'RNScreenshot',
    ];
    const hits: string[] = [];
    for (const file of filesUnder(path.join(root, 'src'))) {
      if (file.endsWith('architecture.test.ts')) continue;
      const text = readFileSync(file, 'utf8');
      for (const token of forbidden) {
        if (text.includes(token)) hits.push(`${path.relative(root, file)} contains ${token}`);
      }
    }
    expect(hits).toEqual([]);
  });

  it('keeps browser logic free of native modules', () => {
    const hits: string[] = [];
    for (const file of filesUnder(path.join(root, 'src', 'logic'))) {
      const text = readFileSync(file, 'utf8');
      if (/from ['"]react-native['"]|from ['"]expo|from ['"]@react-native/.test(text)) {
        hits.push(path.relative(root, file));
      }
    }
    expect(hits).toEqual([]);
  });

  it('depends on react-native-webview, which uses WebKit on iOS', () => {
    const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
    expect(pkg.dependencies['react-native-webview']).toBeTruthy();
    expect(pkg.dependencies['expo-secure-store']).toBeTruthy();
    expect(pkg.dependencies.expo.startsWith('~58.') || pkg.dependencies.expo.startsWith('58.')).toBe(true);
  });
});
