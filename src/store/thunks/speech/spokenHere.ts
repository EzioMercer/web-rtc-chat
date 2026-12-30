import { spokenOf } from '../../../core/chat/spokenOf.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import type { LanguageCounts } from '../../../core/speech/usualLanguages.ts';
import { usualLanguages } from '../../../core/speech/usualLanguages.ts';
import { data } from '../../../core/storage/data.ts';
import type { AppThunk } from '../../store.ts';
import { savesChat } from '../search/savesChat.ts';

// The languages usually spoken in chat `key` (see usualLanguages), by the texts there are: the saved ones, and those of
// the chats that aren't saved.
export const spokenHere = (key: string): AppThunk<Promise<string[]>> => async (dispatch, getState) => {
  const { app: { language }, chat } = getState();
  const inChat: LanguageCounts = {};
  const inAll: LanguageCounts = {};

  const add = (counts: LanguageCounts, code: string, count: number) => {
    counts[code] = (counts[code] ?? 0) + count;
  };

  Object.entries(chat).filter(([id]) => !dispatch(savesChat(id))).forEach(([id, { messages }]) => {
    messages.forEach((message) => {
      const code = spokenOf(message)?.language;

      if (code) {
        add(inAll, code, 1);

        if (id === key) {
          add(inChat, code, 1);
        }
      }
    });
  });

  if (isSaving()) {
    const saved = await data.speechLanguages(key);

    Object.entries(saved.inChat).forEach(([code, count]) => add(inChat, code, count));
    Object.entries(saved.inAll).forEach(([code, count]) => add(inAll, code, count));
  }

  return usualLanguages(language, inChat, inAll);
};
