import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

const DIR = 'tests/unit';
const files = readdirSync(DIR).filter(file => file.endsWith('.test.ts')).map(file => join(DIR, file));
// `vi.mock` only replaces a module that isn't loaded yet, and `vi.resetModules` leaves the libraries loaded, so these
// files need modules of their own.
const mocking = files.filter(file => /vi\.(mock|resetModules)\(/.test(readFileSync(file, 'utf8')));

// Vitest takes any style file for an empty one, but for those code reads as text: the core colours and the themes (see
// core/theme/colors).
const css = { include: [/\.css\?raw$/] };

// The unit tests: plain functions and reducers in Node, without the app's build steps (see vite.config.ts). Files that
// mock nothing share the modules they load, instead of each loading them again (most of the time went there): one
// that changes something kept in a module, or `process.env.TZ`, puts it back after itself.
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'shared', css, include: files.filter(file => !mocking.includes(file)), isolate: false } },
      { test: { name: 'mocking', css, include: mocking } },
      // Two apps take a second or two, and several times that on a busy computer.
      { test: { name: 'devices', include: ['tests/devices/*.test.ts'], isolate: false, testTimeout: 30_000 } },
    ],
  },
});
