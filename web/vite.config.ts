import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { vortexMobileLogic } from './mobile-plugin';
import { renderServiceWorker, shellUrls } from './src/logic/sw';

const dir = path.dirname(fileURLToPath(import.meta.url));

function vortexServiceWorker(): Plugin {
  return {
    name: 'vortex-service-worker',
    apply: 'build',
    writeBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter((name) => name !== 'sw.js' && !name.endsWith('.map'));
      writeFileSync(path.join(dir, 'dist', 'sw.js'), renderServiceWorker(shellUrls(assets)));
    },
  };
}

const tsconfigRaw = {
  compilerOptions: {
    target: 'ES2022',
    useDefineForClassFields: true,
    strict: true,
  },
};

export default defineConfig({
  base: '/vortex-browser/',
  esbuild: { tsconfigRaw },
  plugins: [vortexMobileLogic(), vortexServiceWorker()],
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
