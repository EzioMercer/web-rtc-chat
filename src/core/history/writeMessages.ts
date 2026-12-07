import { type Message, MessageKind } from '../chat/types.ts';
import { data } from '../storage/data.ts';
import { MAX_READ_ROWS } from '../storage/config.ts';
import { fileStore } from '../storage/fileStore.ts';
import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { chatInfoData } from './chatInfoData.ts';
import { detachFiles } from './detachFiles.ts';
import { planMessageWrites } from './planMessageWrites.ts';
import { positions } from './positions.ts';
import type { ChatSnapshot } from './types.ts';

// Every saved message of `chat` gets a whole-number place in the same order, and the loaded ones (`known`) their new
// places: there is room between them again.
const renumber = async (chat: string, known: ReadonlyMap<string, Message>) => {
  await data.write([{ type: ChangeType.Renumber, chat }]);

  const ids = [...known.keys()];
  const places = new Map<string, number>();

  for (let start = 0; start < ids.length; start += MAX_READ_ROWS) {
    const rows = await data.messagesById(chat, ids.slice(start, start + MAX_READ_ROWS));

    rows.forEach(row => places.set(row.id, row.pos));
  }

  positions.set(chat, places);

  return places;
};

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

// Saves `chat` as `now`, given `before`, what was written last, and `known`, each loaded message as it was last
// written or read: only the messages that changed, in one transaction, with the saved content of file messages that
// left (or stopped being files) and the chat's own record (its waiting list and what is unread) if it changed, so the
// record never names messages other than those saved with it.
export const writeMessages = async (
  chat: string,
  before: ChatSnapshot,
  known: ReadonlyMap<string, Message>,
  now: ChatSnapshot,
) => {
  let plan = planMessageWrites(known, now.messages, positions.get(chat) ?? new Map());

  if (!plan) {
    plan = planMessageWrites(known, now.messages, await renumber(chat, known));
  }

  if (!plan) {
    throw new Error('Saved chat: no room to place a message');
  }

  const kinds = new Map(now.messages.map(message => [message.id, message.kind]));
  const files = detachFiles(chat, [
    ...plan.deletes,
    ...plan.upserts.map(row => row.id).filter(id => kinds.get(id) !== MessageKind.File),
  ]);
  const changes: Change[] = [
    ...(plan.upserts.length ? [{ type: ChangeType.PutMessages, chat, rows: plan.upserts } as const] : []),
    ...(plan.deletes.length ? [{ type: ChangeType.DeleteMessages, chat, ids: plan.deletes } as const] : []),
    ...files.changes,
    ...(sameIds(before.waiting, now.waiting) && before.unread === now.unread
      ? []
      : [{ type: ChangeType.SetChatInfo, chat, data: chatInfoData(now.waiting, now.unread) } as const]),
  ];

  if (changes.length) {
    await data.write(changes);
  }

  positions.set(chat, plan.positions);

  if (files.freed.length) {
    await fileStore.remove(files.freed);
  }
};
