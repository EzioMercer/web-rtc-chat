// The build the browser tests run against, in dist-e2e: the same settings as the real one (vite.config.ts), so what is
// tested is what ships. Only five things differ, all of them here, none in the app:
// - The app's modules that the tests import can be asked for at their own addresses (/web-rtc-chat/src/….ts), as in the
//   dev server: each is a file that hands out the app's own instance.
// - Connecting waits less for addresses that never come (see quickGathering).
// - No TURN credentials are asked for: a test connects two browsers on the same machine.
// - The service worker keeps no files, as in the dev server: a test that answers or stops a request itself has to see
//   it. e2e-offline.mjs tests the worker, with real builds.
// - A few components break when a test tells them to (see breakable).
import { createHash } from 'node:crypto';
import { cpSync, globSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, loadConfigFromFile, mergeConfig } from 'vite';
import { breakable } from './breakable.mjs';

const ROOT = resolve(import.meta.dirname, '../..');
const DIR = join(ROOT, 'dist-e2e');

// What the build was made from (see madeFrom), so it is made again only after a change.
const STAMP = join(DIR, 'made-from.txt');
const INPUTS = [
  'src/**',
  'public/**',
  'index.html',
  'package-lock.json',
  'vite.config.ts',
  'scripts/lib/buildApp.mjs',
  'scripts/lib/breakable.mjs',
];

// The app's modules the tests import: every path of one written in them, whole or from src/ on.
const MODULE = /['"`](?:\/web-rtc-chat\/src\/)?((?:core|features|hooks|store|ui|utils)\/[\w./-]+\.tsx?)['"`]/g;

const testedModules = () => {
  const tests = globSync(['scripts/e2e-*.mjs', 'scripts/lib/*.mjs'], { cwd: ROOT })
    .map(file => readFileSync(join(ROOT, file), 'utf8'))
    .join('\n');

  return [...new Set([...tests.matchAll(MODULE)].map(([, path]) => `src/${path}`))].sort();
};

const madeFrom = (modules) => {
  const files = globSync(INPUTS, { cwd: ROOT }).sort().map((file) => {
    const { mtimeMs, size } = statSync(join(ROOT, file));

    return `${file} ${size} ${mtimeMs}`;
  });

  return createHash('sha256').update([...modules, ...files].join('\n')).digest('hex');
};

const lastMadeFrom = () => {
  try {
    return readFileSync(STAMP, 'utf8');
  } catch {
    return null;
  }
};

// Hands out the app's modules at their own addresses. What the page loads at once is collected in `atStart`.
const testModules = (modules, atStart) => ({
  name: 'test-modules',
  buildStart() {
    for (const file of modules) {
      this.emitFile({ type: 'chunk', id: file, fileName: file, preserveSignature: 'strict' });
    }
  },
  buildEnd(error) {
    if (error) {
      return;
    }

    // Each module adds what it imports to the end of the list the loop goes through.
    const found = [...this.getModuleInfo(join(ROOT, 'src/main.tsx')).importedIds];

    for (const id of found) {
      if (!atStart.has(id)) {
        atStart.add(id);
        found.push(...this.getModuleInfo(id)?.importedIds ?? []);
      }
    }
  },
});

// In a container Chromium never says that it has found all its addresses, so the app waits its whole limit, twice for
// each connection. The ones on the same machine are there within a few ms.
const quickGathering = () => ({
  name: 'quick-gathering',
  // The code as written, not as TypeScript's step leaves it.
  enforce: 'pre',
  transform: {
    filter: { id: /[\\/]src[\\/]core[\\/]webrtc[\\/]config\.ts$/ },
    handler: (code) => {
      const quick = code.replace(/(ICE_GATHERING_TIMEOUT_MS) = [\d_]+;/, '$1 = 500;');

      if (quick === code) {
        throw new Error('core/webrtc/config.ts: ICE_GATHERING_TIMEOUT_MS not found');
      }

      return { code: quick, map: null };
    },
  },
});

// Makes the build if anything it is made of has changed since the last one. Returns its folder. Runs in the project's
// folder, as vite.config.ts reads package.json there.
export const buildApp = async () => {
  const modules = testedModules();
  const from = madeFrom(modules);

  if (lastMadeFrom() === from) {
    return DIR;
  }

  const atStart = new Set();
  const { config } = await loadConfigFromFile({ command: 'build', mode: 'production' }, join(ROOT, 'vite.config.ts'));

  await build(mergeConfig({ ...config, plugins: config.plugins.filter(plugin => plugin.name !== 'worker-files') }, {
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    plugins: [testModules(modules, atStart), quickGathering(), breakable()],
    build: {
      outDir: DIR,
      emptyOutDir: true,
      reportCompressedSize: false,
      rolldownOptions: {
        output: {
          // What the page loads at once stays together in one file, as in the real build, instead of being spread over
          // a file for each set of tests' modules that share it.
          codeSplitting: { groups: [{ name: 'app', test: id => atStart.has(id) }] },
        },
      },
    },
    define: { 'import.meta.env.VITE_TURN_URL': '""' },
  }));
  // SQLite's own files, for the test that opens a database without the app.
  cpSync(join(ROOT, 'src/vendor/sqlite3mc'), join(DIR, 'src/vendor/sqlite3mc'), { recursive: true });
  writeFileSync(STAMP, from);

  return DIR;
};
