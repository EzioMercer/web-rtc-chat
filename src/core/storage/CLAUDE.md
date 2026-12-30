# core/storage

the ONLY folder allowed to touch browser storage (lint enforces it). early.ts: the theme and colour, the one thing in
localStorage, as index.html's script reads it before the first paint. kv.ts: what is needed before unlock (meta,
deviceKey, languages, dbkey, store: the StorePlace), in IndexedDB. data.ts: everything else, behind one interface
(engineTypes: fixed reads, Change lists written all or nothing; messages, each chat's waiting list, files' rows, small
pictures, what is said in them, values, the map): sqliteEngine asks sqliteWorker, an encrypted SQLite (the only importer of
vendor/sqlite3mc, lint enforces it; only its fixed SQL, every value bound, never written into SQL, and checked first).
It also keeps the list of words that searching reads (`words`, see core/search), by triggers on the messages, their files' rows and what is said in those (`texts`). What is
deleted really leaves the file, words too (secure_delete, FTS5's secure-delete; with a whole chat the list is written
anew): `tests/devices/wiping`. A start that fails is tried from the beginning next time and says why: not downloaded
(MissingFile) or WebAssembly turned off (`errors.noWasm`, asked before by checkWasm).

**Where** (StorePlace, chosen by findPlace when the identity is made): Files, the browser's private file storage
(OPFS), or IndexedDb where it gives none (private windows of Safari and Firefox). There installIdbVfs gives SQLite a
file kept by openIdbFile: all of it in the worker's memory, in 4 KB blocks, those a transaction changed written to
IndexedDB in one transaction right after it, before the write is answered; what can't be saved is undone in memory too.
The cipher is above it, so the blocks are encrypted. The whole database is in memory there (the saved map too), which
is fine for what a private window gathers.

fileStore: files' content in 1 MB sealed pieces, through fileWorker (fileOps): one OPFS file per content, or its pieces
in an IndexedDB database of their own. A file stays open for a moment after its last piece (FILE_OPEN_MS; while open
nothing else can open or delete it: whatever deletes one lets go of it first), and opening or deleting one that a worker
just stopped or a tab just closed still holds is tried again (whileHeld). wipe: both databases and every OPFS file
