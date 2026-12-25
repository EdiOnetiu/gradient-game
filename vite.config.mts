import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/gradient-game/',
  build: {
    outDir: 'build',
    rolldownOptions: {
      output: {
        // The large Daily list seldom changes, so an update need not load it again.
        codeSplitting: { groups: [{ name: 'daily', test: /daily\.json$/ }] },
      },
    },
  },
  server: { host: '127.0.0.1', port: 3000 },
  test: {
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['**/*.test.ts', 'src/tests/**', '**/fixtures/**'],
    },
    dir: 'src',
    // Tests that need another time zone set it themselves.
    env: { TZ: 'UTC' },
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
  },
});
