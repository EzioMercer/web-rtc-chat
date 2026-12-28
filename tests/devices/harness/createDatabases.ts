import type { IDBKeyRange as FakeRange } from 'fake-indexeddb';
import type { Clock, Owner } from './createClock.ts';
import { loadScript } from './loadScript.ts';

type FakeDb = typeof import('fake-indexeddb');
type Handled = Record<'onsuccess' | 'onerror' | 'onabort' | 'oncomplete' | 'onupgradeneeded' | 'onblocked', null>;
// The parts of fake-indexeddb's own objects this looks into.
type Transaction = Handled & { _state: string; _requests: { request: Handled }[]; abort: () => void; db: Connection };
type Connection = { _rawDatabase: { transactions: Transaction[] }; close: () => void };
type Opening = Partial<Handled> & { transaction: Transaction | null };

const forget = (target: Partial<Handled>) => {
  Object.assign(target, {
    onsuccess: null,
    onerror: null,
    onabort: null,
    oncomplete: null,
    onupgradeneeded: null,
    onblocked: null,
  });
};

// A device whose storage is full: what this transaction saves fails, what it reads or deletes doesn't.
const refuse = (transaction: IDBTransaction) => {
  const open = transaction.objectStore.bind(transaction);

  transaction.objectStore = (name) => {
    const store = open(name);
    const put = store.put.bind(store);

    store.put = (...what) => {
      const request = put(...what);

      request.addEventListener('success', () => {
        transaction.abort();
        Object.assign(transaction, { error: new DOMException('No room', 'QuotaExceededError') });
      });

      return request;
    };

    return store;
  };

  return transaction;
};

// IndexedDB for a test's devices (fake-indexeddb), working in the test's own time.
export const createDatabases = async (clock: Clock) => {
  const run = await loadScript<FakeDb>('fake-indexeddb', ['globalThis', 'setImmediate']);
  const { IDBFactory, IDBKeyRange } = run({ setImmediate: clock.task }, clock.task);

  return {
    IDBKeyRange: IDBKeyRange as typeof FakeRange,
    // One device's storage: it stays when its page goes.
    storage: () => new IDBFactory(),
    // `storage` as one page of the device sees it. `leave`: the page is gone, and as in a browser what it was still
    // writing is not written. `isFull`: whether nothing more fits on the device now.
    forPage: (storage: InstanceType<FakeDb['IDBFactory']>, page: Owner, isFull: () => boolean) => {
      const connections: Connection[] = [];
      const requests: Opening[] = [];

      return {
        api: {
          open: (name: string, version?: number) => {
            const request = storage.open(name, version);

            requests.push(request as unknown as Opening);
            // The page went before the new database was made: it isn't.
            request.addEventListener('upgradeneeded', () => {
              if (!page.alive) {
                request.transaction?.abort();
              }
            });
            request.addEventListener('success', () => {
              const connection = request.result as unknown as Connection;

              if (page.alive) {
                const begin = request.result.transaction.bind(request.result);

                request.result.transaction = (stores, mode, options) => {
                  const transaction = begin(stores, mode, options);

                  return mode === 'readwrite' && isFull() ? refuse(transaction) : transaction;
                };
                connections.push(connection);
              } else {
                connection.close();
              }
            });

            return request;
          },
          deleteDatabase: (name: string) => storage.deleteDatabase(name),
          databases: () => storage.databases(),
          cmp: (a: unknown, b: unknown) => storage.cmp(a, b),
        },
        leave: () => {
          requests.forEach((request) => {
            forget(request);
            // One still being made is as if never begun.
            request.transaction?.abort();
          });
          connections.forEach((connection) => {
            connection._rawDatabase.transactions.filter(({ db }) => db === connection).forEach((transaction) => {
              forget(transaction);
              transaction._requests.forEach(({ request }) => forget(request));

              if (transaction._state !== 'finished' && transaction._state !== 'committing') {
                transaction.abort();
              }
            });
            connection.close();
          });
        },
      };
    },
  };
};

export type Databases = Awaited<ReturnType<typeof createDatabases>>;
