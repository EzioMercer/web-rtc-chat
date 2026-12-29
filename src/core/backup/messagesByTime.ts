import { messageRow } from '../history/messageRow.ts';
import type { StoredMessage } from '../history/types.ts';
import { type Change, ChangeType, type MessageRow } from '../storage/engineTypes.ts';

// What saves the messages of restored chats, all chats together in the order of their times: so they lie in the
// database (see sqliteWorker), and each then goes at its end. Chat after chat, every one would be squeezed in between
// those before it, which takes up to twice as long.
export const messagesByTime = (messages: Map<string, StoredMessage[]>): Change[] => {
  const all = [...messages]
    .flatMap(([chat, list]) => list.map((message, i) => ({ chat, row: messageRow(message, i) })));
  const changes: { type: ChangeType.PutMessages; chat: string; rows: MessageRow[] }[] = [];

  all.sort((a, b) => a.row.at - b.row.at).forEach(({ chat, row }) => {
    const last = changes.at(-1);

    if (last?.chat === chat) {
      last.rows.push(row);
    } else {
      changes.push({ type: ChangeType.PutMessages, chat, rows: [row] });
    }
  });

  return changes;
};
