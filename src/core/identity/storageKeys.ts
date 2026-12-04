// What kv keeps: only what is needed before unlock. Everything else is saved behind the data interface (see data).
export const STORAGE_KEYS = {
  meta: 'meta',
  deviceKey: 'deviceKey',
  // Which engine holds the saved data (StoreKind), and the SQLite database's key, encrypted with the data key.
  store: 'store',
  dbKey: 'dbkey',
  // The language chosen in the app (a code like "ru"), or nothing to follow the device. Not encrypted: the setup and
  // unlock screens need it, and it is the app's setting, nothing the user wrote.
  language: 'language',
  // The languages downloaded to this device (codes), besides English, which is built in. Not encrypted, like the
  // language: the first screen's list needs it.
  languages: 'languages',
} as const;
