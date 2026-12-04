// The parts of SQLite's JavaScript API (sqlite3.mjs) the app uses: see https://sqlite.org/wasm/doc/trunk/api-oo1.md
// and https://sqlite.org/wasm/doc/trunk/persistence.md#vfs-opfs-sahpool. Values are only ever bound, never written
// into SQL text.
export type SqlValue = string | number | null | Uint8Array<ArrayBuffer>;

// A prepared statement: values are bound to its `?`s, then it runs (step) and is ready for the next values (reset).
export type Statement = {
  bind: (values: SqlValue[]) => Statement;
  stepReset: () => Statement;
  finalize: () => void;
};

export type Database = {
  // Runs the app's fixed SQL, with values bound to its `?`s (and returns the rows when asked).
  exec: ((options: { sql: string; bind?: SqlValue[]; rowMode: 'array'; returnValue: 'resultRows' }) => SqlValue[][])
    & ((options: { sql: string; bind?: SqlValue[] }) => Database)
    & ((sql: string) => Database);
  prepare: (sql: string) => Statement;
  // Runs `callback` in one transaction: all or nothing (rolled back if it throws).
  transaction: <T>(callback: (db: Database) => T) => T;
  close: () => void;
};

export type PoolUtil = {
  wipeFiles: () => Promise<void>;
  vfsName: string;
};

export type Sqlite3 = {
  oo1: {
    DB: new (options: { filename: string; flags: string; vfs?: string }) => Database;
  };
  capi: {
    // SQLite3 Multiple Ciphers: an encrypting layer named "multipleciphers-<vfs>" over the VFS `vfs`. 0 is success.
    sqlite3mc_vfs_create: (vfs: string, makeDefault: number) => number;
    sqlite3mc_version: () => string;
  };
  installOpfsSAHPoolVfs: (options: { name: string; initialCapacity?: number }) => Promise<PoolUtil>;
};

// Thrown by SQLite with its result code (26: not a database, e.g. the wrong key).
export type Sqlite3Error = Error & { resultCode?: number };

declare const sqlite3InitModule: (options?: {
  // Where a file it needs (sqlite3.wasm) is served from.
  locateFile?: (path: string, prefix: string) => string;
  print?: (...args: unknown[]) => void;
  printErr?: (...args: unknown[]) => void;
  // Fetches and starts sqlite3.wasm in its place; `onSuccess` is called once it runs. Its own way never reports a
  // failed download (the promise above then never settles).
  instantiateWasm?: (
    imports: WebAssembly.Imports,
    onSuccess: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void,
  ) => object;
}) => Promise<Sqlite3>;

export default sqlite3InitModule;
