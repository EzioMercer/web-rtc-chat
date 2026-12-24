import type { Chat } from '../../../core/chat/types.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { mergeRows, type PlacedMessage, type Stretch } from '../../../core/history/mergeRows.ts';
import { positions } from '../../../core/history/positions.ts';
import { messagesLoaded } from '../../chat/chatSlice.ts';
import { isSavedChat } from '../../contacts/isSavedChat.ts';
import type { AppThunk } from '../../store.ts';

// Reads more of chat `key` from the saved data and puts it among its loaded messages (see mergeRows). It runs in the
// saver's queue, so it never reads while a write is under way; `read` gets the places of the loaded messages (see
// positions) and gives the stretches it read. Nothing happens for a chat that isn't saved, or before the saved chats
// were read. Resolves when the store has them.
export const readSaved = (
  key: string,
  read: (places: ReadonlyMap<string, number>) => Promise<Stretch[]>,
): AppThunk<Promise<void>> => (dispatch, getState) => historySaver.run(async () => {
  if (!isSaving() || !historyState.loaded || !isSavedChat(getState().contacts, key)) {
    return;
  }

  const places = positions.get(key) ?? new Map<string, number>();
  const stretches = await read(places);

  if (!stretches.some(stretch => stretch.rows.length || stretch.after === null || stretch.before === null)) {
    return;
  }

  let merged: Pick<Chat, 'messages' | 'gaps'> = chatOf(getState().chat, key);
  const added: PlacedMessage[] = [];

  for (const stretch of stretches) {
    const next = mergeRows(merged.messages, merged.gaps, places, stretch);

    next.added.forEach(({ message, pos }) => places.set(message.id, pos));
    added.push(...next.added);
    merged = next;
  }

  positions.set(key, places);
  historySaver.adopt(key, added.map(({ message }) => message));
  dispatch(messagesLoaded({ key, messages: merged.messages, gaps: merged.gaps }));
});
