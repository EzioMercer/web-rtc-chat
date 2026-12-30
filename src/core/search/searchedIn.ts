import type { Message } from '../chat/types.ts';
import type { StoredMessage } from '../history/types.ts';
import type { Speech } from '../speech/types.ts';
import { FAR_POINTS } from './config.ts';
import { searchedText } from './searchedText.ts';
import { SearchScope } from './SearchScope.ts';
import type { Searched } from './types.ts';
import { wordsIn } from './wordsIn.ts';

// What a search looks through in a message: what is written in it, then what is said in it. Between the two stand empty
// words, as many as put them far apart (see pointsOf): the last word written is no neighbour of the first one said, and
// SQLite's word list, with a column for each, knows none either.
export const searchedIn = (
  message: Message | StoredMessage,
  speech: Speech | null | undefined,
  scope: SearchScope,
): Searched => {
  const written = scope === SearchScope.Voice ? '' : searchedText(message);
  const spoken = scope === SearchScope.Text ? '' : speech?.text ?? '';

  if (!written || !spoken) {
    return { text: written || spoken, words: wordsIn(written || spoken), said: written.length };
  }

  const said = written.length + 1;

  return {
    text: `${written}\n${spoken}`,
    words: [
      ...wordsIn(written),
      ...Array.from({ length: FAR_POINTS }, () => ({ word: '', at: said, length: 0 })),
      ...wordsIn(spoken).map(word => ({ ...word, at: said + word.at })),
    ],
    said,
  };
};
