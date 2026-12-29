import type { StoredMessage } from '../history/types.ts';
import { askedPieces } from './askedPieces.ts';
import { LAST_GROUP, MAX_SEARCH_READ, SEARCH_READ_GROWTH } from './config.ts';
import { foundAs } from './foundAs.ts';
import { groupOf } from './groupOf.ts';
import { nearMatch } from './nearMatch.ts';
import { phraseOf } from './phraseOf.ts';
import { pointsOf } from './pointsOf.ts';
import { searchedText } from './searchedText.ts';
import { searchMatch } from './searchMatch.ts';
import type { Found } from './types.ts';
import { wordsIn } from './wordsIn.ts';

// A saved message: its number, its chat and itself as saved (its JSON).
type Row = { num: number; chat: string; data: string };

// SQLite's word list. `has`: whether anything fits a question. `read`: the newest `most` messages that fit it, of those
// numbered below `before` (null: of all).
type WordList = {
  has: (match: string) => boolean;
  read: (match: string, before: number | null, most: number) => Row[];
};

// The best `limit` saved messages for what was typed, by group (see groupOf), each group the newest first. The word
// list can't count points, so messages found are read for that, but as few as can be: it is asked for the narrowest
// first (all of it together, word for word), then wider, until nothing that is left could be better.
export const nearestSaved = (typed: string, limit: number, { has, read }: WordList): Found[] => {
  const pieces = askedPieces(typed);

  if (!pieces.length) {
    return [];
  }

  const whole = pieces.map(({ words }) => has(phraseOf(words, false)));
  const all = searchMatch(pieces);
  const groups: Row[][] = Array.from({ length: LAST_GROUP + 1 }, () => []);
  const known = new Map<number, number>();

  const groupFor = ({ num, data }: Row): number => {
    const text = searchedText(JSON.parse(data) as StoredMessage);
    const group = known.get(num) ?? groupOf(pointsOf(text, wordsIn(text), pieces, whole) ?? Infinity);

    known.set(num, group);

    return group;
  };

  // Each question, and the last group that it has all of. The first one can only be asked when all pieces but the last
  // are somewhere whole (only the end of a question may be a beginning); with one piece it has all that are whole.
  const questions = [
    ...(whole.slice(0, -1).every(Boolean)
      ? [{ match: phraseOf(pieces.flatMap(({ words }) => words), !whole.at(-1)), upTo: pieces.length > 1 ? 0 : 1 }]
      : []),
    ...(pieces.length > 1 ? [{ match: nearMatch(pieces), upTo: 1 }] : []),
    { match: all, upTo: LAST_GROUP },
  ];
  // The groups before this one are complete.
  let from = 0;

  // Whether there are enough of the groups that are complete and the next one: what is read is older and no better.
  const enough = () => groups.slice(0, from + 1).reduce((sum, { length }) => sum + length, 0) >= limit;

  const ask = (match: string, upTo: number) => {
    let before: number | null = null;
    let most = Math.min(limit, MAX_SEARCH_READ);

    while (true) {
      const rows = read(match, before, most);

      for (const row of rows) {
        const group = groupFor(row);

        if (group >= from && group <= upTo && groups[group].length < limit) {
          groups[group].push(row);
        }

        if (enough()) {
          return;
        }
      }

      if (rows.length < most) {
        return;
      }

      before = rows[rows.length - 1].num;
      most = Math.min(most * SEARCH_READ_GROWTH, MAX_SEARCH_READ);
    }
  };

  for (const { match, upTo } of questions) {
    ask(match, upTo);

    if (enough() || match === all) {
      break;
    }

    from = upTo + 1;
  }

  return groups.flatMap((rows, group) => rows.map(({ chat, data }) => ({ group, chat, data })))
    .slice(0, limit)
    .map(({ group, chat, data }) => foundAs(chat, JSON.parse(data) as StoredMessage, typed, group));
};
