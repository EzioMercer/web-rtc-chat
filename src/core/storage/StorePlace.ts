// Where an identity's saved data lies (see findPlace). Saved: never change a number, add new ones at the end.
export enum StorePlace {
  // Windows without file storage: SQLite's encrypted file and the files' content, in pieces, in IndexedDB.
  IndexedDb = 0,
  // The browser's private file storage.
  Files = 1,
}
