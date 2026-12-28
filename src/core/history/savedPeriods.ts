import type { Shelf } from '../chat/Shelf.ts';
import type { Period } from '../../utils/Period.ts';
import { periodAfter } from '../../utils/periodAfter.ts';
import { periodStart } from '../../utils/periodStart.ts';
import { savedFrom } from './savedFrom.ts';

// The days, months or years (their starts, see periodStart) from `from` up to `to` in which `chat`, or only its list
// `shelf`, has a saved message shown: one read for each that has any (two on a list), so a month's days are at most 31
// reads, however many messages.
export const savedPeriods = async (
  chat: string,
  from: number,
  to: number,
  period: Period,
  shelf?: Shelf,
): Promise<number[]> => {
  const found: number[] = [];

  for (let at = from; at < to;) {
    const next = await savedFrom(chat, at, shelf);

    if (!next || next.message.at >= to) {
      break;
    }

    found.push(periodStart(next.message.at, period));
    at = periodAfter(next.message.at, period);
  }

  return found;
};
