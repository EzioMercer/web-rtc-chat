// The parts of SQLite's JavaScript API (sqlite3.mjs) the app uses: see https://sqlite.org/wasm/doc/trunk/api-oo1.md
// and https://sqlite.org/wasm/doc/trunk/persistence.md#vfs-opfs-sahpool. Values are only ever bound, never written
// into SQL text.
export type SqlValue = string | number | null | Uint8Array<ArrayBuffer>;

// A prepared statement: values are bound to its `?`s, then it runs (step) and is ready for the next values (reset). A
// question gives one row at each step, while there is one (`get`).
export type Statement = {
  bind: (values: SqlValue[]) => Statement;
  stepReset: () => Statement;
  step: () => boolean;
  get: (into: []) => SqlValue[];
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
  // A function SQL can call. `deterministic`: the same values give the same answer; `innocuous`: triggers may call it.
  createFunction: (
    name: string,
    run: (context: Pointer, ...values: SqlValue[]) => SqlValue,
    options: { deterministic?: boolean; innocuous?: boolean },
  ) => Database;
  close: () => void;
};

export type PoolUtil = {
  wipeFiles: () => Promise<void>;
  vfsName: string;
};

// An address in SQLite's own memory.
export type Pointer = number | bigint;

// One of SQLite's C structs, made in its memory or laid over one that is there: https://sqlite.org/wasm/doc/trunk/c-structs.md
type Struct<Fields> = Fields & { pointer: Pointer; dispose: () => void };
type StructType<Fields> = (new (at?: Pointer) => Struct<Fields>) & { structInfo: { sizeof: number } };

type VfsFields = {
  $iVersion: number;
  $szOsFile: number;
  $mxPathname: number;
  $zName: Pointer;
  $xRandomness: Pointer;
  $xSleep: Pointer;
  $xCurrentTime: Pointer;
  $xCurrentTimeInt64: Pointer;
};

type Methods = Record<string, (...args: never[]) => number>;

export type Sqlite3 = {
  oo1: {
    // `flags`: "c" makes the file if it isn't there, "w" doesn't.
    DB: new (options: { filename: string; flags: string; vfs?: string }) => Database;
  };
  capi: {
    // SQLite3 Multiple Ciphers: an encrypting layer named "multipleciphers-<vfs>" over the VFS `vfs`. 0 is success.
    sqlite3mc_vfs_create: (vfs: string, makeDefault: number) => number;
    sqlite3mc_version: () => string;
    sqlite3_vfs_find: (name: string | null) => Pointer;
    sqlite3_vfs: StructType<VfsFields>;
    sqlite3_io_methods: StructType<{ $iVersion: number }>;
    sqlite3_file: StructType<{ $pMethods: Pointer }>;
    SQLITE_CANTOPEN: number;
    SQLITE_IOCAP_UNDELETABLE_WHEN_OPEN: number;
    SQLITE_IOERR_SHORT_READ: number;
    SQLITE_NOTFOUND: number;
    SQLITE_OPEN_CREATE: number;
  };
  // Its memory: https://sqlite.org/wasm/doc/trunk/api-wasm.md
  wasm: {
    heap8u: () => Uint8Array;
    poke32: (at: Pointer, value: number) => void;
    poke64: (at: Pointer, value: bigint) => void;
    allocCString: (text: string) => Pointer;
    cstrToJs: (at: Pointer) => string;
    cstrncpy: (to: Pointer, from: Pointer, length: number) => number;
  };
  // Where SQLite keeps its files, written in JavaScript: https://sqlite.org/wasm/doc/trunk/api-c-style.md#vfs
  vfs: {
    installVfs: (parts: Partial<Record<'io' | 'vfs', { struct: Struct<object>; methods: Methods }>>) => void;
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
