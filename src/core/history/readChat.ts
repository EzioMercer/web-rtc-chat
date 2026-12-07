import { messageById } from '../chat/messageById.ts';
import type { Message } from '../chat/types.ts';
import { MAX_READ_ROWS } from '../storage/config.ts';
import { data } from '../storage/data.ts';
import { historySaver } from './historySaver.ts';
import { isSaving } from './isSaving.ts';
import { placedMessages } from './placedMessages.ts';

// Every message of `chat`, in order, a page at a time, for what needs a whole chat (a backup): from the saved data
// once what waits to be saved is written, each loaded one (in `loaded`) as the store has it. A chat that isn't saved
// is all in `loaded`.
export const readChat = async (
  chat: string,
  loaded: Message[],
  onPage: (messages: Message[]) => void | Promise<void>,
) => {
  if (!isSaving()) {
    await onPage(loaded);

    return;
  }

  await historySaver.flush();

  for (let rows = await data.messagesAfter(chat, null, MAX_READ_ROWS); rows.length;) {
    const page = placedMessages(rows).map(({ message }) => messageById(loaded, message.id) ?? message);

    await onPage(page);
    rows = rows.length < MAX_READ_ROWS ? [] : await data.messagesAfter(chat, rows[rows.length - 1].pos, MAX_READ_ROWS);
  }
};
