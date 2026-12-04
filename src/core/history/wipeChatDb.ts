import { chatDb } from '../storage/chatDb.ts';
import { chatDbState } from './chatDbState.ts';

// Deletes the chats' database (everything saved goes, or the identity turns temporary). If that fails the file
// stays, encrypted with a key that is gone with the rest: the next identity that saves deletes it first (see
// ensureChatDb).
export const wipeChatDb = async () => {
  chatDbState.openFor = null;
  chatDbState.opening = null;
  chatDbState.persistent = true;
  await chatDb.wipe().catch((err: unknown) => console.error('Saved chats not deleted yet', err));
};
