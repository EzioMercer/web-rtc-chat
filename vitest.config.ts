import { defineConfig } from 'vitest/config';

// The unit tests: plain functions and reducers in Node, without the app's build steps (see vite.config.ts).
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
