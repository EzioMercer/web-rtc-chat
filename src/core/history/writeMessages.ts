import { type Message, MessageKind } from '../../store/chat/types.ts';
import { data } from '../storage/data.ts';
import { fileStore } from '../storage/fileStore.ts';
import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { detachFiles } from './detachFiles.ts';
import { planMessageWrites } from './planMessageWrites.ts';
import { positions } from './positions.ts';

// Saves `chat` as `now`, given `before`, what was written last: only the messages that changed, in one transaction,
// with the saved content of file messages that left (or stopped being files).
export const writeMessages = async (chat: string, before: Message[], now: Message[]) => {
  const plan = planMessageWrites(before, now, positions.get(chat) ?? new Map());
  const kinds = new Map(now.map(message => [message.id, message.kind]));
  const files = detachFiles(chat, [
    ...plan.deletes,
    ...plan.upserts.map(row => row.id).filter(id => kinds.get(id) !== MessageKind.File),
  ]);
  const changes: Change[] = [
    ...(plan.upserts.length ? [{ type: ChangeType.PutMessages, chat, rows: plan.upserts } as const] : []),
    ...(plan.deletes.length ? [{ type: ChangeType.DeleteMessages, chat, ids: plan.deletes } as const] : []),
    ...files.changes,
  ];

  await data.write(changes);
  positions.set(chat, plan.positions);

  if (files.freed.length) {
    await fileStore.remove(files.freed);
  }
};
