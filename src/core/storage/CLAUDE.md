# core/storage

the ONLY folder allowed to touch browser storage (lint enforces it). early.ts: the theme and colour, the one thing in
localStorage, as index.html's script reads it before the first paint. kv.ts: what is needed before unlock (meta,
deviceKey, languages, dbkey, store: which engine). data.ts: everything else, behind one interface (engineTypes: fixed
reads, Change lists written all or nothing; messages, each chat's waiting list, files' rows, small pictures, values, the
map) with two engines: sqliteEngine (sqliteWorker: encrypted SQLite in OPFS, the only importer of vendor/sqlite3mc, lint
enforces it; only its fixed SQL, every value bound, never written into SQL, and checked first) or idbEngine (IndexedDB,
each record sealed and bound to its place; chats and messages under keyed hashes) where SQLite can't run (no
WebAssembly, not downloaded, no file storage as in private windows). moveData: IndexedDB to SQLite once it can run
(resumable): the rows and map behind a screen (`moveSavedData`), then moveFiles moves the files in the background
(`moveSavedFiles`, the sidebar's FilesMoving bar), MOVE_PIECES at a time, each batch written to OPFS then deleted from
IndexedDB in one locked step (fileOps.copy), alongside new files; fileOps reads a piece not yet moved from IndexedDB
meanwhile. fileStore: files' content in 1 MB sealed pieces, through fileWorker (fileOps, on the page without workers):
one OPFS file per content with SQLite, IndexedDB otherwise. A file stays open for a moment after its last piece
(FILE_OPEN_MS; while open nothing else can open or delete it: whatever deletes one lets go of it first), and opening or
deleting one that a worker just stopped or a tab just closed still holds is tried again (whileHeld). wipe: both
databases and every OPFS file
