import { needsCare } from '../../store/chat/needsCare.ts';
import { type ChatState, type Message, MessageKind, type Unread } from '../../store/chat/types.ts';
import { data } from '../storage/data.ts';
import { type Change, ChangeType, ValueName } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { readValue } from '../storage/readValue.ts';
import { fileIndex } from './fileIndex.ts';
import { fromStored } from './fromStored.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { positions } from './positions.ts';
import type { StoredMessage } from './types.ts';

// What is unread in each of these chats, as saved: a first unread message that isn't in its chat any more (or
// anything this version can't read) is dropped.
const keepUnread = (saved: Record<string, Unread>, conversations: Record<string, Message[]>, wanted: Set<string>) => {
  const unread: Record<string, Unread> = {};

  Object.entries(saved).forEach(([chat, value]) => {
    const from = typeof value?.from === 'string' && conversations[chat]?.some(m => m.id === value.from)
      ? value.from
      : undefined;
    const dot = value?.dot === true;

    if (wanted.has(chat) && (from !== undefined || dot)) {
      unread[chat] = { ...(from === undefined ? {} : { from }), ...(dot ? { dot } : {}) };
    }
  });

  return unread;
};

// Deletes what belongs to no chat (a contact deleted while the tab closed), the saved content of messages that
// aren't files any more, content no message uses, and saved content no row names (the tab closed while it was
// written or deleted). What is left is the file index.
const removeLeftovers = async (conversations: Record<string, Message[]>, strays: string[]) => {
  const changes: Change[] = strays.map(chat => ({ type: ChangeType.DeleteChat, chat }));
  const files = new Set(Object.entries(conversations).flatMap(([chat, messages]) => messages
    .filter(message => message.kind === MessageKind.File).map(message => memoryFileKey(chat, message.id))));
  const gone = new Set(strays);
  const blobs = new Map((await data.blobs()).map(blob => [blob.id, blob]));
  const used = new Set<string>();

  (await data.attachments()).forEach(({ chat, message, blob }) => {
    const key = memoryFileKey(chat, message);

    if (gone.has(chat)) {
      return;
    }

    if (files.has(key) && blobs.has(blob)) {
      fileIndex.byMessage.set(key, blob);
      used.add(blob);
    } else {
      changes.push({ type: ChangeType.Detach, chat, message });
    }
  });

  blobs.forEach((blob, id) => {
    if (used.has(id)) {
      fileIndex.blobs.set(id, blob);
    } else {
      changes.push({ type: ChangeType.DeleteBlob, id });
    }
  });

  await data.write(changes);
  await fileStore.remove((await fileStore.owners()).filter(id => !fileIndex.blobs.has(id)));
};

// Each chat's saved waiting list (see ChatState.waiting), keeping only the messages that are there and still need
// something done (one may have changed as it was read: see fromStored).
const keepWaiting = async (conversations: Record<string, Message[]>) => {
  const now = Date.now();
  const waiting: Record<string, string[]> = {};

  for (const { chat, ids } of await data.waiting()) {
    const byId = new Map((conversations[chat] ?? []).map(message => [message.id, message]));
    const kept = ids.filter((id) => {
      const message = byId.get(id);

      return message !== undefined && needsCare(message, now);
    });

    if (kept.length) {
      waiting[chat] = kept;
    }
  }

  return waiting;
};

// Reads the saved chats of `contacts` (a message that can't be read is skipped). Must run once the vault is
// unlocked and the saved data open. A temporary identity has none.
export const loadHistory = async (contacts: string[]): Promise<ChatState> => {
  positions.clear();
  fileIndex.byMessage.clear();
  fileIndex.blobs.clear();
  historyState.loaded = false;

  if (!isSaving()) {
    return { conversations: {}, unread: {}, waiting: {} };
  }

  const wanted = new Set(contacts);
  const conversations: Record<string, Message[]> = {};
  const strays: string[] = [];

  for (const chat of await data.chats()) {
    if (!wanted.has(chat)) {
      strays.push(chat);
      continue;
    }

    const messages: Message[] = [];
    const places = new Map<string, number>();

    for (const row of await data.messages(chat)) {
      try {
        const message = fromStored(JSON.parse(row.data) as StoredMessage);

        if (message.id === row.id) {
          messages.push(message);
          places.set(row.id, row.pos);
        }
      } catch (err) {
        console.error('A saved message could not be read', err);
      }
    }

    positions.set(chat, places);

    if (messages.length) {
      conversations[chat] = messages;
    }
  }

  const unread = await readValue<Record<string, Unread>>(ValueName.Unread).catch(() => null) ?? {};
  const waiting = await keepWaiting(conversations);

  await removeLeftovers(conversations, strays);
  historyState.loaded = true;

  return {
    conversations,
    unread: keepUnread(unread, conversations, wanted),
    waiting,
  };
};
