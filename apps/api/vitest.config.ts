import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.spec.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/**/*.test.ts', 'src/main.ts'],
    },
  },
  resolve: {
    alias: {
      '@sandmarket/types': resolve(__dirname, '../../packages/types/src'),
      '@sandmarket/config': resolve(__dirname, '../../packages/config/src'),
    },
  },
});
