import { createRequire } from 'node:module';
import path from 'node:path';
import { Script } from 'node:vm';
import { rolldown } from 'rolldown';

type Run<T> = (...globals: unknown[]) => T;

const HARNESS = import.meta.dirname;

const STANDINS = {
  'nostr-tools/pool': 'pool.ts',
  'nostr-tools/pure': 'pure.ts',
  'nostr-tools/nip44': 'nip44.ts',
  'hash-wasm': 'hashWasm.ts',
  './startVideoWorker.ts': 'startVideoWorker.ts',
};

const build = async (input: string, names: string[]) => {
  const bundle = await rolldown({
    cwd: path.resolve(HARNESS, '../../..'),
    input,
    platform: 'browser',
    logLevel: 'silent',
    resolve: {
      alias: Object.fromEntries(Object.entries(STANDINS).map(([name, file]) => (
        [name, path.join(HARNESS, 'standins', file)]))),
    },
    transform: {
      define: {
        'import.meta.env': JSON.stringify({ BASE_URL: '/', DEV: false, VITE_TURN_URL: '', VITE_RELAYS: 'wss://relay' }),
        // No language but English, and none of their emoji words.
        'import.meta.glob': '(() => ({}))',
        'import.meta.url': '"https://app.test/app.js"',
        'process.env.NODE_ENV': '"production"',
      },
    },
  });
  const { output: [{ code }] } = await bundle.generate({ format: 'cjs', codeSplitting: false, sourcemap: 'inline' });

  await bundle.close();

  // Its own module and globals each time it runs (a name of its own may be the same as a global's). All on the first
  // line, so the source map still fits.
  const params = ['module', 'exports', 'require', ...names].join(', ');
  const script = new Script(`(${params}) => { (() => { ${code}\n})(); }`, {
    filename: path.join(HARNESS, `${path.basename(input, '.ts')}.bundle.js`),
  });
  const run = script.runInThisContext() as (...args: unknown[]) => void;
  const require = createRequire(import.meta.url);

  return (...globals: unknown[]) => {
    const module = { exports: {} };

    run(module, module.exports, require, ...globals);

    return module.exports;
  };
};

const built = new Map<string, Promise<Run<unknown>>>();

// `input` (a file or a package) with all it needs as one script, made once: each run of it is a copy of its own, with
// nothing shared with another, and finds `names` as its globals.
export const loadScript = <T>(input: string, names: string[]): Promise<Run<T>> => {
  const found = built.get(input) ?? build(input, names);

  built.set(input, found);

  return found as Promise<Run<T>>;
};
