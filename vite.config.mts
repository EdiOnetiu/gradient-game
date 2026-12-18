import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/gradient-game/',
  build: { outDir: 'build' },
  server: { host: '127.0.0.1', port: 3000 },
  test: { environment: 'jsdom', setupFiles: './src/setupTests.ts' },
});
