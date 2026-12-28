import type { Message } from '../../../core/chat/types.ts';
import type { ShelfMonth } from './types.ts';

// A list's messages, the newest first, month by month.
export const shelfMonths = (messages: Message[], startOfMonth: (at: number) => number): ShelfMonth[] => {
  const months: ShelfMonth[] = [];

  messages.forEach((message) => {
    const start = startOfMonth(message.at);

    if (months.at(-1)?.start !== start) {
      months.push({ start, messages: [] });
    }

    months[months.length - 1].messages.push(message);
  });

  return months;
};
