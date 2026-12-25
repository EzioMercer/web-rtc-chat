import type { Pins } from '../chat/types.ts';
import { waitingOf } from '../chat/waitingOf.ts';
import { chatInfoData } from '../history/chatInfoData.ts';
import { keepPins } from '../history/keepPins.ts';
import { messageRow } from '../history/messageRow.ts';
import type { StoredMessage } from '../history/types.ts';
import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { now } from '../time/now.ts';

// The changes that save a restored chat: its messages as rows, in order, and its own record: its waiting list, worked
// out from all its messages (see Chat.waiting), and its pins. Nothing in it is unread.
export const chatChanges = (chat: string, messages: StoredMessage[], pins: Pins | undefined): Change[] => [
  {
    type: ChangeType.PutMessages,
    chat,
    rows: messages.map(messageRow),
  },
  {
    type: ChangeType.SetChatInfo,
    chat,
    data: chatInfoData({ waiting: waitingOf(messages, now()), pins: keepPins(pins, messages) }),
  },
];
