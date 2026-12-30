import { type Change, type Engine } from '../../../src/core/storage/engineTypes.ts';
import { type SqliteAnswer, SqliteOp, type SqliteRequest } from '../../../src/core/storage/sqliteTypes.ts';
import { StorePlace } from '../../../src/core/storage/StorePlace.ts';
import { createClock } from './createClock.ts';
import { createDatabases } from './createDatabases.ts';
import { createWorkers } from './createWorkers.ts';
import { SearchScope } from '../../../src/core/search/SearchScope.ts';

type Reply = { id: number; answer?: SqliteAnswer; error?: string };

// The app's own SQLite worker with a new database of its own, asked as the page does, without the rest of the app.
export const createStore = async (key: string) => {
  const clock = createClock();
  const databases = await createDatabases(clock);
  const storage = databases.storage();
  const { forPage } = await createWorkers(clock, databases);
  const { Worker } = forPage({
    globals: { crypto, console, Date, IDBKeyRange: databases.IDBKeyRange },
    storage,
    isFull: () => false,
  });
  const worker = new Worker(new URL('file:///sqliteWorker.ts'));
  const replies = new Map<number, Reply>();
  let next = 0;

  worker.onmessage = ({ data }) => replies.set((data as Reply).id, data as Reply);

  // Asks, and gives what waits for the answer: several can be on their way at once. `stop`: of a search.
  const start = (request: SqliteRequest) => {
    next += 1;

    const id = next;

    worker.postMessage({ id, request });

    return {
      isOver: () => replies.has(id),
      stop: () => worker.postMessage({ id, request: { op: SqliteOp.StopSearch } }),
      over: async (): Promise<SqliteAnswer> => {
        if (!await clock.until(() => replies.has(id), 60_000)) {
          throw new Error('The worker never answered');
        }

        const { answer, error } = replies.get(id) ?? {};

        if (error !== undefined || answer === undefined) {
          throw new Error(error);
        }

        return answer;
      },
    };
  };

  const ask = (request: SqliteRequest) => start(request).over();

  await ask({ op: SqliteOp.Open, key, place: StorePlace.IndexedDb, fresh: true });

  return {
    clock,
    storage,
    start,
    write: (...changes: Change[]) => ask({ op: SqliteOp.Write, changes }),
    search: (typed: string, limit = 50, scope = SearchScope.All) => (
      ask({ op: SqliteOp.Search, typed, scope, limit }) as ReturnType<Engine['search']>
    ),
  };
};
