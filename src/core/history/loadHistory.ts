import { messageById } from '../chat/messageById.ts';
import { needsCare } from '../chat/needsCare.ts';
import { type ChatState, type Message, MessageKind, type Unread } from '../chat/types.ts';
import { data } from '../storage/data.ts';
import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { MAX_READ_ROWS } from '../storage/config.ts';
import { fileIndex } from './fileIndex.ts';
import { fromStored } from './fromStored.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { positions } from './positions.ts';
import type { StoredChatInfo, StoredMessage } from './types.ts';

// What is unread in a chat, as saved: a first unread message that isn't in the chat any more (or anything this
// version can't read) is dropped.
const keepUnread = (value: Unread | undefined, messages: Message[]): Unread | undefined => {
  const from = typeof value?.from === 'string' && messageById(messages, value.from) ? value.from : undefined;
  const dot = value?.dot === true;

  return from !== undefined || dot ? { ...(from === undefined ? {} : { from }), ...(dot ? { dot } : {}) } : undefined;
};

// The saved waiting list of a chat (see ChatState.waiting), keeping only the messages that are there and still need
// something done (one may have changed as it was read: see fromStored).
const keepWaiting = (ids: unknown, messages: Message[], now: number): string[] => {
  const byId = new Map(messages.map(message => [message.id, message]));

  return (Array.isArray(ids) ? ids : []).filter((id) => {
    const message = typeof id === 'string' ? byId.get(id) : undefined;

    return message !== undefined && needsCare(message, now);
  }) as string[];
};

// Each chat's own record (see ChatInfoRow): its waiting list and what is unread. One that can't be read counts as
// empty.
const readChatInfo = async (conversations: Record<string, Message[]>, wanted: Set<string>) => {
  const now = Date.now();
  const waiting: Record<string, string[]> = {};
  const unread: Record<string, Unread> = {};

  for (const row of await data.chatInfo()) {
    const messages = conversations[row.chat] ?? [];
    let info: StoredChatInfo = {};

    try {
      info = JSON.parse(row.data) as StoredChatInfo;
    } catch (err) {
      console.error('A saved chat record could not be read', err);
    }

    const ids = keepWaiting(info?.waiting, messages, now);
    const kept = keepUnread(info?.unread, messages);

    if (wanted.has(row.chat) && ids.length) {
      waiting[row.chat] = ids;
    }

    if (wanted.has(row.chat) && kept) {
      unread[row.chat] = kept;
    }
  }

  return { waiting, unread };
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

  (await data.attachments()).forEach(({ chat, message, blob }) => {
    const key = memoryFileKey(chat, message);

    if (gone.has(chat)) {
      return;
    }

    const row = blobs.get(blob);

    if (files.has(key) && row) {
      fileIndex.attach(chat, message, row);
    } else {
      changes.push({ type: ChangeType.Detach, chat, message });
    }
  });

  blobs.forEach((_, id) => {
    if (!fileIndex.has(id)) {
      changes.push({ type: ChangeType.DeleteBlob, id });
    }
  });

  await data.write(changes);
  await fileStore.remove((await fileStore.owners()).filter(id => !fileIndex.has(id)));
};

// Reads the saved chats of `contacts` (a message that can't be read is skipped). Must run once the vault is
// unlocked and the saved data open. A temporary identity has none.
export const loadHistory = async (contacts: string[]): Promise<ChatState> => {
  positions.clear();
  fileIndex.clear();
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

    const rows = [];

    for (let page = await data.messagesAfter(chat, null, MAX_READ_ROWS); page.length;) {
      rows.push(...page);
      page = page.length < MAX_READ_ROWS
        ? []
        : await data.messagesAfter(chat, page[page.length - 1].pos, MAX_READ_ROWS);
    }

    for (const row of rows) {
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

  const { waiting, unread } = await readChatInfo(conversations, wanted);

  await removeLeftovers(conversations, strays);
  historyState.loaded = true;

  return { conversations, unread, waiting };
};
