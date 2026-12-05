// Whether one of the app's IndexedDB databases is there, without opening it (which would make it).
export const idbExists = async (name: string): Promise<boolean> => (await indexedDB.databases())
  .some(db => db.name === name);
