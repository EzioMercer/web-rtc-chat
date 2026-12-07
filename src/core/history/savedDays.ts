import { startOfDay } from '../../utils/startOfDay.ts';
import { savedFrom } from './savedFrom.ts';

// The days (their starts, see startOfDay) from `from` up to `to` on which `chat` has a saved message shown: one read
// a day that has any, so a month is at most 31, however many messages it holds.
export const savedDays = async (chat: string, from: number, to: number): Promise<number[]> => {
  const days: number[] = [];

  for (let at = from; at < to;) {
    const found = await savedFrom(chat, at);

    if (!found || found.message.at >= to) {
      break;
    }

    const day = startOfDay(found.message.at);

    days.push(day);
    // The next day's start (noon first: a day with a clock change is an hour shorter or longer).
    at = startOfDay(new Date(day).setHours(36));
  }

  return days;
};
