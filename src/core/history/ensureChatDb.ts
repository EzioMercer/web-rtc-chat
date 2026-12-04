import { bytesToHex } from '../crypto/bytesToHex.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { vault } from '../identity/vault.ts';
import { chatDb } from '../storage/chatDb.ts';
import { SQLITE_NOTADB } from '../storage/config.ts';
import { kv } from '../storage/kv.ts';
import { chatDbState } from './chatDbState.ts';
import { historyKeys } from './historyKeys.ts';
import { isSaving } from './isSaving.ts';
import { openRecord } from './openRecord.ts';
import { sealRecord } from './sealRecord.ts';

const KEY_BYTES = 32;

// The database key: random, saved encrypted with the data key (so changing the protection doesn't touch it). None
// yet, or one this identity can't open (left by another identity): a new key, and the old file is deleted first.
const databaseKey = async (): Promise<Uint8Array<ArrayBuffer>> => {
  const sealed = await kv.get<Uint8Array<ArrayBuffer>>(historyKeys.dbKey);
  const saved = sealed ? await openRecord(historyKeys.dbKey, sealed).catch(() => null) : null;

  if (saved?.length === KEY_BYTES) {
    return saved;
  }

  await chatDb.wipe();

  const fresh = randomBytes(KEY_BYTES);

  await kv.set(historyKeys.dbKey, await sealRecord(historyKeys.dbKey, fresh));

  return fresh;
};

const open = async () => {
  const key = await databaseKey();
  const hex = bytesToHex(key);

  key.fill(0);

  try {
    chatDbState.persistent = (await chatDb.open(hex)).persistent;
  } catch (err) {
    if ((err as { code?: number }).code !== SQLITE_NOTADB) {
      throw err;
    }

    // The file doesn't open with its key (damaged): what it held can't be read by anyone, so it starts anew.
    console.error('Saved chats could not be read; starting with an empty database', err);
    await chatDb.wipe();
    chatDbState.persistent = (await chatDb.open(hex)).persistent;
  }
};

// Opens the chats' database for the unlocked identity, once per data key; every use of it waits for this first.
export const ensureChatDb = (): Promise<void> => {
  const dataKey = vault.vaultKey;

  if (!dataKey || !isSaving()) {
    return Promise.reject(new Error('Identity is locked'));
  }

  if (chatDbState.openFor === dataKey && chatDbState.opening) {
    return chatDbState.opening;
  }

  const opening = open().catch((err: unknown) => {
    if (chatDbState.opening === opening) {
      chatDbState.openFor = null;
      chatDbState.opening = null;
    }

    throw err;
  });

  chatDbState.openFor = dataKey;
  chatDbState.opening = opening;

  return opening;
};
