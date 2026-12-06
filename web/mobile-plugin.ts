import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

const dir = path.dirname(fileURLToPath(import.meta.url));
const virtualRoot = path.join(dir, 'src/.virtual');
const mobileRoot = path.join(dir, '../mobile/src');

function clean(id: string): string {
  return id.split('?')[0];
}

function isVirtual(id: string): boolean {
  const file = clean(id);
  return file === virtualRoot || file.startsWith(virtualRoot + path.sep);
}

/**
 * Serve the phone app's plain TypeScript from a path inside this package.
 * Vite otherwise reads mobile/tsconfig.json, which extends Expo, and the web build does not install Expo.
 */
export function vortexMobileLogic(): Plugin {
  return {
    name: 'vortex-mobile-logic',
    enforce: 'pre',
    resolveId(source, importer) {
      if (source.startsWith('@vortex/')) {
        const rel = source.slice('@vortex/'.length);
        return path.join(virtualRoot, rel.endsWith('.ts') ? rel : `${rel}.ts`);
      }
      if (importer && isVirtual(importer) && source.startsWith('.')) {
        const target = path.normalize(path.join(path.dirname(clean(importer)), source));
        return target.endsWith('.ts') ? target : `${target}.ts`;
      }
      return null;
    },
    load(id) {
      if (!isVirtual(id)) return null;
      const rel = path.relative(virtualRoot, clean(id));
      return readFileSync(path.join(mobileRoot, rel), 'utf8');
    },
  };
}
