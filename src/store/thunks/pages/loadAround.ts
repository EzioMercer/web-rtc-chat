import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { PAGE_MESSAGES } from '../../../core/history/config.ts';
import { placedMessages } from '../../../core/history/placedMessages.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { readSaved } from './readSaved.ts';

// Half a page on each side of the message gone to.
const HALF = Math.ceil(PAGE_MESSAGES / 2);

// Makes sure message `id` of chat `key` is loaded with the messages around it, to be shown there (a reply's quote, a
// date). Resolves to whether it is loaded (false: it isn't in the chat, or was deleted).
export const loadAround = (key: string, id: string): AppThunk<Promise<boolean>> => async (dispatch, getState) => {
  const has = () => messageById(chatOf(getState().chat, key).messages, id) !== undefined;

  const { messages: loaded, gaps } = chatOf(getState().chat, key);
  const at = loaded.findIndex(message => message.id === id);
  const next = loaded[at + 1];
  // A message loaded on its own: its neighbours are read with it.
  const alone = at >= 0 && gaps.includes(id) && (next === undefined || gaps.includes(next.id));

  if (at >= 0 && !alone) {
    return true;
  }

  await dispatch(readSaved(key, async () => {
    const [row] = await data.messagesById(key, [id]);

    if (!row) {
      return [];
    }

    const before = await data.messagesBefore(key, row.pos, HALF);
    const after = await data.messagesAfter(key, row.pos, HALF);

    return [{
      rows: placedMessages([...before, row, ...after]),
      after: before.length < HALF ? null : undefined,
      before: after.length < HALF ? null : undefined,
    }];
  }));

  return has();
};
