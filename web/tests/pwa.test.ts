import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { PAGES_BASE, renderServiceWorker, shellUrls } from '../src/logic/sw';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');

describe('installable web app', () => {
  it('has the iPhone home-screen tags and a standalone manifest on the Pages path', () => {
    const html = readFileSync(path.join(here, '../index.html'), 'utf8');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('apple-mobile-web-app-title');
    expect(html).toContain('apple-touch-icon');
    expect(html).toContain('manifest.webmanifest');
    expect(html).toContain('viewport-fit=cover');

    const manifest = JSON.parse(readFileSync(path.join(here, '../public/manifest.webmanifest'), 'utf8')) as {
      display: string;
      start_url: string;
      scope: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe(PAGES_BASE);
    expect(manifest.scope).toBe(PAGES_BASE);
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    expect(manifest.icons.every((icon) => icon.src.startsWith(PAGES_BASE))).toBe(true);
  });

  it('caches the offline shell under the GitHub Pages subpath', () => {
    const urls = shellUrls(['assets/app.js', 'assets/styles.css']);
    expect(urls).toContain(`${PAGES_BASE}index.html`);
    expect(urls).toContain(`${PAGES_BASE}assets/app.js`);
    const worker = renderServiceWorker(urls);
    expect(worker).toContain(`${PAGES_BASE}index.html`);
    expect(worker).toContain('caches.open');
    expect(worker).toContain("event.request.mode==='navigate'");
  });
});

describe('pages workflow', () => {
  it('deploys the web build with the official Pages actions', () => {
    const workflow = readFileSync(path.join(repo, '.github/workflows/pages.yml'), 'utf8');
    expect(workflow).toContain('actions/configure-pages@v5');
    expect(workflow).toContain('actions/upload-pages-artifact@v3');
    expect(workflow).toContain('actions/deploy-pages@v5');
    expect(workflow).toContain('pages: write');
    expect(workflow).toContain('id-token: write');
    expect(workflow).toContain('web/dist');
    expect(workflow).toMatch(/branches:\s*\[main\]/);
    expect(workflow).toContain("github.ref == 'refs/heads/main'");
  });
});
