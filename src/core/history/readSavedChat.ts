import type { Message } from '../chat/types.ts';
import { MAX_READ_ROWS } from '../storage/config.ts';
import { data } from '../storage/data.ts';
import { isSaving } from './isSaving.ts';
import { placedMessages } from './placedMessages.ts';

// Every message of `chat`, in order, a page at a time: from the saved data, each loaded one (in `loaded`) as the store
// has it. Those not saved (the device is full) come last, as they are the chat's newest. A chat that isn't saved is
// all in `loaded`. Run it in historySaver's queue, or nothing holds the saved data still between two pages.
export const readSavedChat = async (
  chat: string,
  loaded: Message[],
  onPage: (messages: Message[]) => void | Promise<void>,
) => {
  if (!isSaving()) {
    await onPage(loaded);

    return;
  }

  const left = new Map(loaded.map(message => [message.id, message]));

  for (let rows = await data.messagesAfter(chat, null, MAX_READ_ROWS); rows.length;) {
    const page = placedMessages(rows).map(({ message }) => left.get(message.id) ?? message);

    page.forEach(message => left.delete(message.id));
    await onPage(page);
    rows = rows.length < MAX_READ_ROWS ? [] : await data.messagesAfter(chat, rows[rows.length - 1].pos, MAX_READ_ROWS);
  }

  if (left.size) {
    await onPage([...left.values()]);
  }
};
