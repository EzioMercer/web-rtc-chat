import { type Message, MessageKind } from '../../../core/chat/types.ts';
import type { DayGroup } from './types.ts';

// The shown messages by day (`dayOf`: the start of a moment's day), a label wherever the day differs from the message
// above, and where the "Unread messages" line goes: before the first shown one from `line` (the message that was the
// first unread one) on. A chat's times only go forward (see pushMessage), so each day shows once and in order; a time
// that went wrong never pulls the messages after it under its label.
export const listMarks = (messages: Message[], line: string | null, dayOf: (at: number) => number) => {
  const groups: DayGroup[] = [];
  const seen = new Map<number, number>();
  const lineAt = line === null ? -1 : messages.findIndex(message => message.id === line);
  let lineBefore: string | null = null;

  messages.forEach((message, index) => {
    if (message.kind === MessageKind.Deleted) {
      return;
    }

    const day = dayOf(message.at);
    const last = groups.at(-1);

    if (last?.day === day) {
      last.messages.push(message);
    } else {
      const repeats = seen.get(day) ?? 0;

      seen.set(day, repeats + 1);
      groups.push({ day, key: repeats ? `${day}.${repeats}` : String(day), at: message.at, messages: [message] });
    }

    if (lineAt >= 0 && lineBefore === null && index >= lineAt) {
      lineBefore = message.id;
    }
  });

  return { groups, lineBefore };
};
