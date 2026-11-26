export const STORAGE_KEYS = {
  meta: 'meta',
  contacts: 'contacts',
  // Our key for each contact, by contact id, each encrypted with the vault key.
  keys: 'keys',
  settings: 'settings',
  // What our contacts see of us (see ProfileState).
  profile: 'profile',
  deviceKey: 'deviceKey',
  // The language chosen in the app (a code like "ru"), or nothing to follow the device. Not encrypted: the setup and
  // unlock screens need it, and it is the app's setting, nothing the user wrote.
  language: 'language',
} as const;
