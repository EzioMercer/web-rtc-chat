import type { StoredMessage } from '../history/types.ts';
import { searchedText } from './searchedText.ts';
import { wordsIn } from './wordsIn.ts';

// The words of a message as saved (its JSON), as SQLite keeps them to find it by: with a space between each. Empty: it
// can't be found by any.
export const savedWords = (data: string): string => {
  try {
    return wordsIn(searchedText(JSON.parse(data) as StoredMessage)).map(({ word }) => word).join(' ');
  } catch {
    // Not a message this version knows: it is still saved.
    return '';
  }
};
