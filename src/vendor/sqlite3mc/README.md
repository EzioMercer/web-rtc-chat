# SQLite3 Multiple Ciphers (WebAssembly)

Encrypted SQLite for the saved data (`src/core/storage/sqliteWorker.ts` is the only code that loads it).

- What: SQLite3 Multiple Ciphers 2.7.1, built on SQLite 3.54.1: SQLite with encryption (ChaCha20-Poly1305 by
  default), compiled to WebAssembly by its author.
- From: the official release
  https://github.com/utelle/SQLite3MultipleCiphers/releases/tag/v2.7.1,
  file `sqlite3mc-2.7.1-sqlite-3.54.1-wasm.zip`
  (SHA-256 `be082d143a7865d22a1bfa2a66c5fe1d04eff41b8a78a370e942ea6fc0f3afac`), unchanged.
- Files: `sqlite3.mjs` and `sqlite3.wasm` from its `jswasm/` folder. `sqlite3.d.mts` is ours: the types of the
  parts the app uses.
- Update: `node scripts/get-sqlite.mjs` (change its version and SHA-256 first), then run the e2e tests:
  `scripts/e2e-storage.mjs` opens a file saved by 2.7.1 (`scripts/fixtures/`) with the new version.
- Licences: SQLite3 Multiple Ciphers is MIT (`LICENSE`); SQLite is in the public domain; the Emscripten glue code is
  MIT / University of Illinois NCSA (see the comment at the top of `sqlite3.mjs`).
