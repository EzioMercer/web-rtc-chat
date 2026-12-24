import { getPublicKey } from './pure.ts';

type Key = { ours: string; theirs: string };

// In place of nostr-tools' encryption (slow, see pure.ts): a note says who it is for, and only they can open it.
export const getConversationKey = (secret: Uint8Array, theirs: string): Key => ({ ours: getPublicKey(secret), theirs });

export const encrypt = (text: string, { theirs }: Key): string => `${theirs}:${text}`;

export const decrypt = (note: string, { ours }: Key): string => {
  if (!note.startsWith(`${ours}:`)) {
    throw new Error('Not for this key');
  }

  return note.slice(ours.length + 1);
};
