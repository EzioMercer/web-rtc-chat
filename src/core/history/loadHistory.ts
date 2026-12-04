import { type Message, MessageKind, type Unread } from '../../store/chat/types.ts';
import { chatDb } from '../storage/chatDb.ts';
import { kv } from '../storage/kv.ts';
import { ensureChatDb } from './ensureChatDb.ts';
import { fromStored } from './fromStored.ts';
import { historyKeys } from './historyKeys.ts';
import { isSaving } from './isSaving.ts';
import { openJsonRecord } from './openJsonRecord.ts';
import { positions } from './positions.ts';
import { slots } from './slots.ts';
import type { StoredMessage } from './types.ts';

type History = {
  conversations: Record<string, Message[]>;
  unread: Record<string, Unread>;
};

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

// Deletes what belongs to no chat (left over when the tab closed while a chat was deleted or replaced), and the
// pieces of files that belong to no message (a message deleted, or a file not yet saved, when it closed).
const removeLeftovers = async (conversations: Record<string, Message[]>) => {
  const known = new Set(slots.map.values());
  const fileKeys = await kv.keys(historyKeys.files);
  const orphans = new Set(fileKeys.map(historyKeys.slotOf).filter(slot => !known.has(slot)));

  await chatDb.keepSlots([...known]);

  for (const slot of orphans) {
    await kv.deletePrefix(historyKeys.filesOf(slot));
  }

  for (const [chat, slot] of slots.map) {
    const files = new Set((conversations[chat] ?? []).filter(m => m.kind === MessageKind.File).map(m => m.id));
    const gone = new Set(fileKeys.filter(key => historyKeys.slotOf(key) === slot).map(historyKeys.fileOf)
      .filter(id => !files.has(id)));

    for (const id of gone) {
      await kv.deletePrefix(historyKeys.chunksOf(slot, id));
    }
  }
};

// Reads the saved chats of `contacts` (a message that can't be read is skipped). Must run once the vault is
// unlocked. A temporary identity has none (and never opens the database).
export const loadHistory = async (contacts: string[]): Promise<History> => {
  positions.clear();
  slots.loaded = false;

  if (!isSaving()) {
    slots.map = new Map();

    return { conversations: {}, unread: {} };
  }

  await ensureChatDb();

  const sealedSlots = await kv.get<Uint8Array<ArrayBuffer>>(historyKeys.slots);
  const sealedUnread = await kv.get<Uint8Array<ArrayBuffer>>(historyKeys.unread);
  const saved = sealedSlots ? await openJsonRecord<Record<string, string>>(historyKeys.slots, sealedSlots) : {};
  const wanted = new Set(contacts);

  slots.map = new Map(Object.entries(saved).filter(([chat]) => wanted.has(chat)));
  slots.version = 0;
  slots.saved = slots.map.size === Object.keys(saved).length ? 0 : -1;

  const conversations: Record<string, Message[]> = {};

  for (const [chat, slot] of slots.map) {
    const messages: Message[] = [];
    const places = new Map<string, number>();

    for (const row of await chatDb.load(slot)) {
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

  const unread = sealedUnread
    ? await openJsonRecord<Record<string, Unread>>(historyKeys.unread, sealedUnread).catch(() => null) ?? {}
    : {};

  await removeLeftovers(conversations);
  slots.loaded = true;

  return {
    conversations,
    unread: keepUnread(unread, conversations, wanted),
  };
};
