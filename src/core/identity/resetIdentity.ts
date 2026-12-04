import { data } from '../storage/data.ts';
import { kv } from '../storage/kv.ts';

// Deletes everything saved on this device: identity, contacts, chats, files and the map.
export const resetIdentity = async () => {
  await kv.clear();
  await data.wipe();
};
