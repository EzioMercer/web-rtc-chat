import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Clock, Owner } from './createClock.ts';
import type { Databases } from './createDatabases.ts';
import { loadScript } from './loadScript.ts';

type Handler = ((event: { data: unknown }) => void) | null;
// What a worker of the page needs of the browser: the page's own globals, with a database of its own.
type Around = { globals: object; storage: ReturnType<Databases['storage']>; isFull: () => boolean };

const STORAGE = path.resolve(import.meta.dirname, '../../../src/core/storage');
const SQLITE = path.resolve(STORAGE, '../../vendor/sqlite3mc/sqlite3.wasm');
// The workers the app can't do without: they keep what is saved. Any other can't be started here, and the page then
// does its work itself.
const SCRIPTS = ['sqliteWorker', 'fileWorker'];

// What a worker finds as its globals; anything else is Node's.
const GLOBALS = [
  'self',
  'globalThis',
  'WebAssembly',
  'fetch',
  'navigator',
  'location',
  'process',
  'indexedDB',
  'IDBKeyRange',
  'crypto',
  'Date',
  'setTimeout',
  'clearTimeout',
  'setImmediate',
  'console',
  'Blob',
];

let sqlite: WebAssembly.Module | null = null;

// SQLite itself, compiled once and started at once: the browser's own way takes its time on another thread, so a test
// would run in another order each time.
const wasm = Object.create(WebAssembly, { instantiateStreaming: { value: async (_: unknown, imports: object) => {
  sqlite ??= new WebAssembly.Module(readFileSync(SQLITE));

  return { module: sqlite, instance: new WebAssembly.Instance(sqlite, imports as WebAssembly.Imports) };
} } }) as object;

// Workers for a test's devices, in the same process and in the test's own time. They run the app's own code, with the
// real SQLite. Messages between a page and a worker aren't copied, as a photo here isn't a real Blob.
export const createWorkers = async (clock: Clock, databases: Databases) => {
  const scripts = new Map(await Promise.all(SCRIPTS.map(async name => (
    [name, await loadScript<object>(path.join(STORAGE, `${name}.ts`), GLOBALS)] as const))));

  return {
    // The Worker of one page. `leave`: the page is gone, and all of its workers with it.
    forPage: ({ globals, storage, isFull }: Around) => {
      const running = new Set<{ terminate: () => void }>();

      class PageWorker {
        onmessage: Handler = null;
        onerror: ((event: Event) => void) | null = null;
        private owner: Owner = { alive: true };
        private scope = {
          onmessage: null as Handler,
          postMessage: (data: unknown) => this.deliver(() => this.onmessage?.({ data })),
          // What SQLite looks for there.
          WorkerGlobalScope: class {},
          BigInt64Array,
        };

        private database = databases.forPage(storage, this.owner, isFull);

        constructor(url: URL) {
          const run = scripts.get(path.basename(url.pathname, '.ts'));

          if (!run) {
            throw new Error(`No ${url.pathname} here`);
          }

          const around: Record<string, unknown> = {
            ...globals,
            self: this.scope,
            globalThis: this.scope,
            WebAssembly: wasm,
            // SQLite's own file (see `wasm`).
            fetch: () => null,
            navigator: {},
            location: url,
            indexedDB: this.database.api,
            setTimeout: (job: () => void, ms = 0) => clock.start(this.owner, job, ms),
          };

          Object.assign(this.scope, { crypto: around.crypto, location: url });
          running.add(this);
          run(...GLOBALS.map(name => around[name]));
        }

        private deliver(job: () => void) {
          clock.task(() => this.owner.alive && job());
        }

        postMessage(data: unknown) {
          this.deliver(() => this.scope.onmessage?.({ data }));
        }

        terminate() {
          this.owner.alive = false;
          this.database.leave();
          running.delete(this);
        }
      }

      return { Worker: PageWorker, leave: () => [...running].forEach(worker => worker.terminate()) };
    },
  };
};

export type Workers = Awaited<ReturnType<typeof createWorkers>>;
