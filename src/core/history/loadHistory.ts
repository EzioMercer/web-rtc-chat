import { messageById } from '../chat/messageById.ts';
import { needsCare } from '../chat/needsCare.ts';
import type { ChatState, Message, Pins, Seen, Unread } from '../chat/types.ts';
import { data } from '../storage/data.ts';
import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { MAX_READ_ROWS } from '../storage/config.ts';
import { fileIndex } from './fileIndex.ts';
import { keepPins } from './keepPins.ts';
import { savedStrings } from './savedStrings.ts';
import { PAGE_MESSAGES } from './config.ts';
import { mergeRows } from './mergeRows.ts';
import { placedMessages } from './placedMessages.ts';
import { historyState } from './historyState.ts';
import { isSaving } from './isSaving.ts';
import { positions } from './positions.ts';
import type { StoredChatInfo } from './types.ts';
import { now } from '../time/now.ts';

// What is unread in a chat, as saved: a first unread message that isn't in the chat any more (or anything this
// version can't read) is dropped.
const keepUnread = (value: Unread | undefined, messages: Message[]): Unread | undefined => {
  const from = typeof value?.from === 'string' && messageById(messages, value.from) ? value.from : undefined;
  const dot = value?.dot === true;

  return from !== undefined || dot ? { ...(from === undefined ? {} : { from }), ...(dot ? { dot } : {}) } : undefined;
};

// How far each side has seen the other's messages, as saved (see Seen): anything this version can't read is dropped.
// The messages named needn't be loaded.
const keepSeen = (value: Seen | undefined): Seen | undefined => {
  const mine = typeof value?.mine === 'string' ? value.mine : undefined;
  const point = value?.theirs;
  const theirs = typeof point?.id === 'string' && Number.isFinite(point.at)
    ? { id: point.id, at: point.at }
    : undefined;

  return mine !== undefined || theirs
    ? { ...(mine === undefined ? {} : { mine }), ...(theirs ? { theirs } : {}) }
    : undefined;
};

// The saved waiting list of a chat (see ChatState.waiting), keeping only the messages that are there and still need
// something done (one may have changed as it was read: see fromStored).
const keepWaiting = (ids: unknown, messages: Message[], time: number): string[] => {
  const byId = new Map(messages.map(message => [message.id, message]));

  return (Array.isArray(ids) ? ids : []).filter((id) => {
    const message = typeof id === 'string' ? byId.get(id) : undefined;

    return message !== undefined && needsCare(message, time);
  }) as string[];
};

// Deletes what belongs to no chat (a contact deleted while the tab closed), the saved content of a message that has
// no row (the tab closed between saving a file we chose and saving its message), content no message uses, and saved
// content no row names (the tab closed while it was written or deleted). What is left is the file index.
const removeLeftovers = async (strays: string[]) => {
  const changes: Change[] = strays.map(chat => ({ type: ChangeType.DeleteChat, chat }));
  const gone = new Set(strays);
  const blobs = new Map((await data.blobs()).map(blob => [blob.id, blob]));

  (await data.attachments()).forEach(({ chat, message, blob, hasMessage }) => {
    if (gone.has(chat)) {
      return;
    }

    const row = blobs.get(blob);

    if (hasMessage && row) {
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

// A chat's own record as saved; one that can't be read counts as empty.
const readInfo = (text: string): StoredChatInfo => {
  try {
    return JSON.parse(text) as StoredChatInfo ?? {};
  } catch (err) {
    console.error('A saved chat record could not be read', err);

    return {};
  }
};

// Every saved message of `chat` from place `pos` on (after it), a page at a time.
const readFrom = async (chat: string, pos: number) => {
  const rows = [];

  for (let page = await data.messagesAfter(chat, pos, MAX_READ_ROWS); page.length;) {
    rows.push(...page);
    page = page.length < MAX_READ_ROWS ? [] : await data.messagesAfter(chat, page[page.length - 1].pos, MAX_READ_ROWS);
  }

  return rows;
};

// The ids a chat's saved pins name (see Pins), to load with it.
const pinnedIds = (pins: Pins | undefined) => [...savedStrings(pins?.mine), ...savedStrings(pins?.shared)];

// What of a saved chat is loaded at unlock: its newest page, from its first unread message on if that is further back
// (the count of what is unread is worked out from them), and each message on its waiting list or pinned (see Pins).
// Places go into `places`.
const loadChat = async (chat: string, info: StoredChatInfo, places: Map<string, number>) => {
  const from = typeof info.unread?.from === 'string' ? info.unread.from : undefined;
  let newest = await data.lastMessages(chat, PAGE_MESSAGES);

  if (from !== undefined && !newest.some(row => row.id === from)) {
    const [first] = await data.messagesById(chat, [from]);

    if (first && first.pos < (newest[0]?.pos ?? Infinity)) {
      newest = [first, ...await readFrom(chat, first.pos)];
    }
  }

  const tail = placedMessages(newest);
  const loaded = new Set(tail.map(({ message }) => message.id));
  const alone = [...new Set([...savedStrings(info.waiting), ...pinnedIds(info.pins)])].filter(id => !loaded.has(id));
  let merged = mergeRows([], [], places, {
    rows: tail,
    after: newest.length < PAGE_MESSAGES ? null : undefined,
    before: null,
  });

  tail.forEach(({ message, pos }) => places.set(message.id, pos));

  // Each one on its own: what is around it is read when it is scrolled to.
  for (const row of placedMessages(alone.length ? await data.messagesById(chat, alone) : [])) {
    merged = mergeRows(merged.messages, merged.gaps, places, { rows: [row] });
    places.set(row.message.id, row.pos);
  }

  return merged;
};

// Reads the saved chats of `contacts` (see loadChat; a message that can't be read is skipped). Must run once the
// vault is unlocked and the saved data open. A temporary identity has none.
export const loadHistory = async (contacts: string[]): Promise<ChatState> => {
  positions.clear();
  fileIndex.clear();
  historyState.loaded = false;

  const state: ChatState = { conversations: {}, unread: {}, waiting: {}, gaps: {}, pins: {}, seen: {} };

  if (!isSaving()) {
    return state;
  }

  const wanted = new Set(contacts);
  const strays: string[] = [];
  const infos = new Map((await data.chatInfo()).map(row => [row.chat, readInfo(row.data)]));
  const time = now();

  for (const chat of await data.chats()) {
    if (!wanted.has(chat)) {
      strays.push(chat);
      continue;
    }

    const info = infos.get(chat) ?? {};
    const places = new Map<string, number>();
    const { messages, gaps } = await loadChat(chat, info, places);
    const waiting = keepWaiting(info.waiting, messages, time);
    const unread = keepUnread(info.unread, messages);
    const pins = keepPins(info.pins, messages);
    const seen = keepSeen(info.seen);

    positions.set(chat, places);

    if (messages.length) {
      state.conversations[chat] = messages;
    }

    if (gaps.length) {
      state.gaps[chat] = gaps;
    }

    if (waiting.length) {
      state.waiting[chat] = waiting;
    }

    if (unread) {
      state.unread[chat] = unread;
    }

    if (pins) {
      state.pins[chat] = pins;
    }

    if (seen) {
      state.seen[chat] = seen;
    }
  }

  await removeLeftovers(strays);
  historyState.loaded = true;

  return state;
};
