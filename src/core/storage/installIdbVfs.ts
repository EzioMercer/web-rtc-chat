import type { Pointer, Sqlite3 } from '../../vendor/sqlite3mc/sqlite3.mjs';
import { IDB_BLOCK, SQLITE_FILE } from './config.ts';
import type { IdbFile } from './openIdbFile.ts';

// The name SQLite knows it by.
const NAME = 'indexeddb';
const MAX_PATH = 512;

// Teaches SQLite to use `file` (see openIdbFile) as its database's file: a "VFS", the functions it calls for each read
// and write (https://sqlite.org/vfs.html). Only that one file can be opened: the journal and whatever else SQLite would
// write beside it stays in memory (see the settings in sqliteWorker). Nothing is locked, as only this worker uses it.
export const installIdbVfs = ({ capi, wasm, vfs }: Sqlite3, file: IdbFile): string => {
  const OK = 0;

  const bytes = (at: Pointer, length: number) => wasm.heap8u().subarray(Number(at), Number(at) + length);

  const isOurs = (path: Pointer) => Boolean(path) && wasm.cstrToJs(path) === SQLITE_FILE;

  const isThere = (path: Pointer) => isOurs(path) && file.size() > 0;

  const io = new capi.sqlite3_io_methods();
  const layer = new capi.sqlite3_vfs();
  // SQLite's own, for what has nothing to do with files.
  const usual = new capi.sqlite3_vfs(capi.sqlite3_vfs_find(null));

  io.$iVersion = 1;
  vfs.installVfs({ io: { struct: io, methods: {
    xCheckReservedLock: (_file: Pointer, out: Pointer) => {
      wasm.poke32(out, 0);

      return OK;
    },
    xClose: () => OK,
    xDeviceCharacteristics: () => capi.SQLITE_IOCAP_UNDELETABLE_WHEN_OPEN,
    xFileControl: () => capi.SQLITE_NOTFOUND,
    xFileSize: (_file: Pointer, out: Pointer) => {
      wasm.poke64(out, BigInt(file.size()));

      return OK;
    },
    xLock: () => OK,
    xRead: (_file: Pointer, into: Pointer, length: number, at: bigint) => (
      file.read(bytes(into, length), Number(at)) < length ? capi.SQLITE_IOERR_SHORT_READ : OK
    ),
    xSectorSize: () => IDB_BLOCK,
    // Saved once the transaction is over (see IdbFile.save).
    xSync: () => OK,
    xTruncate: (_file: Pointer, size: bigint) => {
      file.truncate(Number(size));

      return OK;
    },
    xUnlock: () => OK,
    xWrite: (_file: Pointer, from: Pointer, length: number, at: bigint) => {
      file.write(bytes(from, length), Number(at));

      return OK;
    },
  } } });

  layer.$iVersion = 2;
  layer.$szOsFile = capi.sqlite3_file.structInfo.sizeof;
  layer.$mxPathname = MAX_PATH;
  layer.$zName = wasm.allocCString(NAME);
  layer.$xRandomness = usual.$xRandomness;
  layer.$xSleep = usual.$xSleep;
  layer.$xCurrentTime = usual.$xCurrentTime;
  layer.$xCurrentTimeInt64 = usual.$xCurrentTimeInt64;
  usual.dispose();
  vfs.installVfs({ vfs: { struct: layer, methods: {
    xAccess: (_vfs: Pointer, path: Pointer, _flags: number, out: Pointer) => {
      wasm.poke32(out, isThere(path) ? 1 : 0);

      return OK;
    },
    xDelete: () => OK,
    xFullPathname: (_vfs: Pointer, path: Pointer, length: number, out: Pointer) => (
      wasm.cstrncpy(out, path, length) < length ? OK : capi.SQLITE_CANTOPEN
    ),
    xGetLastError: () => OK,
    xOpen: (_vfs: Pointer, path: Pointer, opened: Pointer, flags: number, out: Pointer) => {
      if (!isOurs(path) || !(isThere(path) || flags & capi.SQLITE_OPEN_CREATE)) {
        return capi.SQLITE_CANTOPEN;
      }

      const handle = new capi.sqlite3_file(opened);

      handle.$pMethods = io.pointer;
      handle.dispose();
      wasm.poke32(out, flags);

      return OK;
    },
  } } });

  return NAME;
};
