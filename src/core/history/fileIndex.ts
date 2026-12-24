import type { BlobRow } from '../storage/engineTypes.ts';
import { memoryFileKey } from './memoryFileKey.ts';

// Which saved content each file message has, and what is known of it, as loaded (see loadHistory) and kept up to
// date as files are saved and deleted. Memory only. Every question is answered from a map of its own, so none goes
// through all the files of the device: the content of a message, content by fingerprint and size, the messages that
// use a content, the files of a chat.
const byMessage = new Map<string, string>();
const blobs = new Map<string, BlobRow>();
// `${hash}\n${size}` -> the ids of content with that fingerprint and size (one, as content is kept once).
const byContent = new Map<string, Set<string>>();
// Content id -> the messages (memoryFileKey) that use it.
const users = new Map<string, Set<string>>();
// Chat -> the ids of its messages that have saved content.
const byChat = new Map<string, Set<string>>();
// The ids of content not here yet: its row and the messages that use it came with a backup's text, its bytes follow
// (see restores).
const awaited = new Set<string>();

const contentKey = (hash: string, size: number) => `${hash}\n${size}`;

const add = <K, V>(map: Map<K, Set<V>>, key: K, value: V) => {
  const set = map.get(key);

  if (set) {
    set.add(value);
  } else {
    map.set(key, new Set([value]));
  }
};

const remove = <K, V>(map: Map<K, Set<V>>, key: K, value: V) => {
  const set = map.get(key);

  if (set?.delete(value) && !set.size) {
    map.delete(key);
  }
};

export const fileIndex = {
  // The saved content of message `id` in `chat`, if it has some and it is here.
  of: (chat: string, id: string): BlobRow | undefined => {
    const blob = byMessage.get(memoryFileKey(chat, id));

    return blob === undefined || awaited.has(blob) ? undefined : blobs.get(blob);
  },
  // Saved content with this fingerprint and size, if this device has it.
  find: (hash: string, size: number): BlobRow | undefined => {
    const blob = [...byContent.get(contentKey(hash, size)) ?? []].find(id => !awaited.has(id));

    return blob === undefined ? undefined : blobs.get(blob);
  },
  // The contents with this fingerprint and size that are still to come (one per backup they come from).
  awaiting: (hash: string, size: number): string[] => [...byContent.get(contentKey(hash, size)) ?? []]
    .filter(id => awaited.has(id)),
  // Content still to come, by its id; undefined once it is here or no message uses it any more.
  toCome: (blob: string): BlobRow | undefined => (awaited.has(blob) ? blobs.get(blob) : undefined),
  // Whether the content of message `id` in `chat` is still to come.
  isAwaited: (chat: string, id: string): boolean => awaited.has(byMessage.get(memoryFileKey(chat, id)) ?? ''),
  // The messages that use content `blob`.
  usersOf: (blob: string): { chat: string; id: string }[] => [...users.get(blob) ?? []].map((key) => {
    const [chat, id] = key.split('\n');

    return { chat, id };
  }),
  // Whether content `blob` is used by a message.
  has: (blob: string) => blobs.has(blob),
  // The messages of `chat` whose saved content has this fingerprint and size.
  messagesWith: (chat: string, hash: string, size: number): string[] => {
    const prefix = memoryFileKey(chat, '');

    return [...byContent.get(contentKey(hash, size)) ?? []]
      .filter(blob => !awaited.has(blob))
      .flatMap(blob => [...users.get(blob) ?? []])
      .filter(key => key.startsWith(prefix))
      .map(key => key.slice(prefix.length));
  },
  // The messages of `chat` that have saved content, here or still to come.
  filesOf: (chat: string): string[] => [...byChat.get(chat) ?? []],
  // Ties message `id` of `chat` to content `row` (after detach took away what it had before). `toCome`: its bytes
  // aren't here yet.
  attach: (chat: string, id: string, row: BlobRow, toCome = false) => {
    const key = memoryFileKey(chat, id);

    if (toCome) {
      awaited.add(row.id);
    }

    blobs.set(row.id, row);
    add(byContent, contentKey(row.hash, row.size), row.id);
    byMessage.set(key, row.id);
    add(users, row.id, key);
    add(byChat, chat, id);
  },
  // Takes message `id` of `chat` away from its content: the content's id, and whether no message uses it any more
  // (then it is forgotten too); undefined if the message had none.
  detach: (chat: string, id: string): { blob: string; unused: boolean } | undefined => {
    const key = memoryFileKey(chat, id);
    const blob = byMessage.get(key);

    if (blob === undefined) {
      return undefined;
    }

    byMessage.delete(key);
    remove(users, blob, key);
    remove(byChat, chat, id);

    const unused = !users.has(blob);
    const row = blobs.get(blob);

    if (unused) {
      blobs.delete(blob);
      awaited.delete(blob);

      if (row) {
        remove(byContent, contentKey(row.hash, row.size), blob);
      }
    }

    return { blob, unused };
  },
  clear: () => {
    [byMessage, blobs, byContent, users, byChat, awaited].forEach(map => map.clear());
  },
};
