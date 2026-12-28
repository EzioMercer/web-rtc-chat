import type { Message } from '../../../core/chat/types.ts';
import { SEARCH_PIECE } from '../../../core/search/config.ts';
import { foundIn } from '../../../core/search/foundIn.ts';
import type { Found } from '../../../core/search/types.ts';
import type { AppThunk } from '../../store.ts';

// The messages of chats that aren't saved (a temporary identity's, the manual connection's), all loaded, that a search
// finds: the newest `limit` of them. Looked through in pieces, so the page never waits for a long one.
export const searchLoaded = (
  typed: string,
  chats: string[],
  limit: number,
): AppThunk<Promise<Found[]>> => async (_, getState) => {
  const all: { chat: string; message: Message }[] = chats
    .flatMap(chat => (getState().chat[chat]?.messages ?? []).map(message => ({ chat, message })))
    .reverse()
    .sort((a, b) => b.message.at - a.message.at);
  const found: Found[] = [];

  for (let i = 0; i < all.length && found.length < limit; i += 1) {
    const hit = foundIn(all[i].chat, all[i].message, typed);

    if (hit) {
      found.push(hit);
    }

    if (i % SEARCH_PIECE === SEARCH_PIECE - 1) {
      await new Promise((resolve) => {
        setTimeout(resolve);
      });
    }
  }

  return found;
};
