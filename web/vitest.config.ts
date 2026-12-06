import { defineConfig } from 'vitest/config';
import { vortexMobileLogic } from './mobile-plugin';

export default defineConfig({
  plugins: [vortexMobileLogic()],
  esbuild: {
    tsconfigRaw: {
      compilerOptions: {
        target: 'ES2022',
        useDefineForClassFields: true,
        strict: true,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
