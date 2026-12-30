import type { StoredMessage } from '../history/types.ts';
import { unpackSpeech } from '../speech/unpackSpeech.ts';
import { askedPieces } from './askedPieces.ts';
import { FEW_FOUND, LAST_GROUP, MAX_SEARCH_READ, SEARCH_READ_GROWTH } from './config.ts';
import { foundAs } from './foundAs.ts';
import { groupOf } from './groupOf.ts';
import { nearMatch } from './nearMatch.ts';
import { phraseOf } from './phraseOf.ts';
import { pointsOf } from './pointsOf.ts';
import { searchedIn } from './searchedIn.ts';
import { searchMatch } from './searchMatch.ts';
import type { SearchScope } from './SearchScope.ts';
import type { Found } from './types.ts';

// A saved message: its number, its chat, itself as saved (its JSON), and what is said in it (see packSpeech).
type Row = { num: number; chat: string; data: string; speech?: string };

// What a row has, to be looked through.
const read = ({ data, speech }: Row) => ({
  message: JSON.parse(data) as StoredMessage,
  speech: speech === undefined ? null : unpackSpeech(speech),
});

// SQLite's word list, asked about one scope. `has`: whether anything fits a question. `read`: the newest `most`
// messages that fit it, of those numbered below `before` (null: of all); null once nobody waits for the search any
// more.
type WordList = {
  has: (match: string) => Promise<boolean>;
  read: (match: string, before: number | null, most: number) => Promise<Row[] | null>;
};

// The best `limit` saved messages for what was typed, by group (see groupOf), each group the newest first. The word
// list can't count points, so messages found are read for that, but as few as can be: it is asked for the narrowest
// first (all of it together, word for word), then wider, until nothing that is left could be better. Between two reads
// messages may come and go: what is found stays right but for those. Nothing when nobody waits for it any more.
export const nearestSaved = async (
  typed: string,
  scope: SearchScope,
  limit: number,
  { has, read: readList }: WordList,
): Promise<Found[]> => {
  const pieces = askedPieces(typed);

  if (!pieces.length) {
    return [];
  }

  const whole = await Promise.all(pieces.map(({ words }) => has(phraseOf(words, false))));

  const groupFor = (row: Row): number => {
    const { message, speech } = read(row);
    const { text, words } = searchedIn(message, speech, scope);

    return groupOf(pointsOf(text, words, pieces, whole) ?? Infinity);
  };

  const all = searchMatch(pieces);
  // Each question, and the last group it has all of. The first can only be asked when all pieces but the last are
  // somewhere whole (only the end of a question may be a beginning); with one piece it has all that are whole, or, when
  // none is, all there is. `few`: only the beginning is read, which is all of it when few messages have these words.
  const questions: { match: string; upTo: number; few?: boolean }[] = [
    ...(whole.slice(0, -1).every(Boolean)
      ? [{ match: phraseOf(pieces.flatMap(({ words }) => words), !whole.at(-1)), upTo: pieces.length > 1 ? 0 : 1 }]
      : []),
    ...(pieces.length > 1 ? [{ match: all, upTo: LAST_GROUP, few: true }, { match: nearMatch(pieces), upTo: 1 }] : []),
    ...(pieces.length > 1 || whole[0] ? [{ match: all, upTo: LAST_GROUP }] : []),
  ];
  const seen = new Set<number>();
  // The newest found of each group, newest first.
  const groups: Row[][] = Array.from({ length: LAST_GROUP + 1 }, () => []);
  // The groups before this one are complete, and all that fits this question was read.
  let from = 0;
  let done: string | null = null;

  // Whether nothing that is still to come, older than message `last`, could be among the best.
  const isEnough = (last: number) => groups.slice(0, from).flat().length
    + groups[from].filter(({ num }) => num >= last).length >= limit;

  const best = () => groups.flatMap((rows, group) => rows.map(row => ({ group, row })))
    .slice(0, limit)
    .map(({ group, row }) => {
      const { message, speech } = read(row);

      return foundAs(row.chat, message, speech, { typed, scope, group });
    });

  for (const { match, upTo, few } of questions) {
    // Leaving out what was read takes its time too: only when it was much.
    const asked = done !== null && seen.size > MAX_SEARCH_READ ? `(${match}) NOT (${done})` : match;
    let before: number | null = null;
    let most = few ? Math.max(limit, FEW_FOUND) : limit;
    let isOver = false;

    while (!isOver && most > 0) {
      most = Math.min(most, MAX_SEARCH_READ);

      const rows = await readList(asked, before, most);

      if (!rows) {
        return [];
      }

      rows.filter(({ num }) => !seen.has(num)).forEach((row) => {
        seen.add(row.num);
        groups[groupFor(row)].push(row);
      });
      groups.forEach(group => group.sort((a, b) => b.num - a.num).splice(limit));
      isOver = rows.length < most;
      before = rows.at(-1)?.num ?? before;

      if (before !== null && isEnough(before)) {
        return best();
      }

      most = few ? 0 : most * SEARCH_READ_GROWTH;
    }

    if (isOver) {
      from = upTo + 1;
      done = match;
    }

    if (from > LAST_GROUP) {
      break;
    }
  }

  return best();
};
