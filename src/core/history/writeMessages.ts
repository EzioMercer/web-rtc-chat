import { type Message, MessageKind } from '../chat/types.ts';
import { data } from '../storage/data.ts';
import { fileStore } from '../storage/fileStore.ts';
import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { chatInfoData } from './chatInfoData.ts';
import { detachFiles } from './detachFiles.ts';
import { planMessageWrites } from './planMessageWrites.ts';
import { positions } from './positions.ts';
import type { ChatSnapshot } from './types.ts';

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

// Saves `chat` as `now`, given `before`, what was written last, and `known`, each loaded message as it was last
// written or read: only the messages that changed, in one transaction, with the saved content of file messages that
// left (or stopped being files) and the chat's own record (its waiting list, what is unread, its pins and what is
// to be told as seen) if it changed, so the record never names messages other than those saved with it.
export const writeMessages = async (
  chat: string,
  before: ChatSnapshot,
  known: ReadonlyMap<string, Message>,
  now: ChatSnapshot,
) => {
  const plan = planMessageWrites(known, now.messages, positions.get(chat) ?? new Map());

  const kinds = new Map(now.messages.map(message => [message.id, message.kind]));
  const files = detachFiles(chat, [
    ...plan.deletes,
    ...plan.upserts.map(row => row.id).filter(id => kinds.get(id) !== MessageKind.File),
  ]);
  const changes: Change[] = [
    ...(plan.upserts.length ? [{ type: ChangeType.PutMessages, chat, rows: plan.upserts } as const] : []),
    ...(plan.deletes.length ? [{ type: ChangeType.DeleteMessages, chat, ids: plan.deletes } as const] : []),
    ...files.changes,
    ...(sameIds(before.waiting, now.waiting) && before.unread === now.unread && before.pins === now.pins
      && before.telling === now.telling
      ? []
      : [{ type: ChangeType.SetChatInfo, chat, data: chatInfoData(now) } as const]),
  ];

  if (changes.length) {
    await data.write(changes);
  }

  positions.set(chat, plan.positions);

  if (files.freed.length) {
    await fileStore.remove(files.freed);
  }
};
