import type { Message } from '../../store/chat/types.ts';
import { chatDb } from '../storage/chatDb.ts';
import { kv } from '../storage/kv.ts';
import { ensureChatDb } from './ensureChatDb.ts';
import { ensureSlot } from './ensureSlot.ts';
import { planMessageWrites } from './planMessageWrites.ts';
import { positions } from './positions.ts';
import { slotListWrites } from './slotListWrites.ts';

// Saves `chat` as `now`, given `before`, what was written last: only the messages that changed, in one transaction.
// The rows go first and then the slot list that points to them: if the tab closes between the two, the rows belong
// to no one and are removed at the next unlock (see loadHistory).
export const writeMessages = async (chat: string, before: Message[], now: Message[]) => {
  await ensureChatDb();

  const slot = ensureSlot(chat);
  const plan = planMessageWrites(before, now, positions.get(chat) ?? new Map());

  if (plan.upserts.length || plan.deletes.length) {
    await chatDb.write(slot, plan.upserts, plan.deletes);
  }

  const list = await slotListWrites();

  if (list.writes.length) {
    await kv.batch(list.writes);
    list.done();
  }

  positions.set(chat, plan.positions);
};
