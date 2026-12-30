import { pause } from '../../utils/pause.ts';
import { spokenOf } from '../chat/spokenOf.ts';
import { askedPieces } from './askedPieces.ts';
import { SEARCH_PIECE } from './config.ts';
import { foundAs } from './foundAs.ts';
import { groupOf } from './groupOf.ts';
import { isWholeAt } from './isWholeAt.ts';
import { pointsOf } from './pointsOf.ts';
import { searchedIn } from './searchedIn.ts';
import type { SearchScope } from './SearchScope.ts';
import { standsAt } from './standsAt.ts';
import type { ChatMessage, Found } from './types.ts';

// The best `limit` of `messages` (the newest first) for what was typed, as nearestSaved gives them of the saved ones.
// Looked through in pieces, so the page never waits for a long chat; aborted, it stops and finds nothing.
export const nearestOf = async (
  messages: ChatMessage[],
  typed: string,
  scope: SearchScope,
  limit: number,
  signal: AbortSignal,
): Promise<Found[]> => {
  const pieces = askedPieces(typed);
  const whole = pieces.map(() => false);
  const hits: ChatMessage[] = [];

  const searched = ({ message }: ChatMessage) => searchedIn(message, spokenOf(message), scope);

  if (!pieces.length) {
    return [];
  }

  for (let i = 0; i < messages.length; i += 1) {
    const { words } = searched(messages[i]);
    const places = words.map((_, at) => at);

    pieces.forEach((piece, n) => {
      whole[n] ||= places.some(at => isWholeAt(piece, words, at));
    });

    if (pieces.every(piece => places.some(at => standsAt(piece, words, at)))) {
      hits.push(messages[i]);
    }

    if (i % SEARCH_PIECE === SEARCH_PIECE - 1) {
      await pause();

      if (signal.aborted) {
        return [];
      }
    }
  }

  const grouped: (ChatMessage & { group: number })[] = [];

  for (let i = 0; i < hits.length; i += 1) {
    const { text, words } = searched(hits[i]);

    grouped.push({ ...hits[i], group: groupOf(pointsOf(text, words, pieces, whole) ?? Infinity) });

    if (i % SEARCH_PIECE === SEARCH_PIECE - 1) {
      await pause();

      if (signal.aborted) {
        return [];
      }
    }
  }

  return grouped.sort((a, b) => a.group - b.group)
    .slice(0, limit)
    .map(({ chat, message, group }) => foundAs(chat, message, spokenOf(message), { typed, scope, group }));
};
