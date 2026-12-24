import { pinSignal } from '../../core/chat/pinSignal.ts';
import { seenSignals } from '../../core/chat/seenSignals.ts';
import { stillToSend } from '../../core/chat/stillToSend.ts';
import type { Chat } from '../../core/chat/types.ts';
import type { KeptSignal } from '../../core/webrtc/types.ts';
import { waitingMessages } from './waitingMessages.ts';

// Everything of a chat that the other side hasn't confirmed, as it is now, in the order it goes: what each message
// still has to bring them, however long ago it was done, then the changes of the shared pins, then which of theirs we
// have seen. The one list of what is still to send: nobody keeps it, it is worked out from the chat, where each change
// is written once, on what it changes, until it is confirmed (see changesDeliveredReducer). Only the waiting list is
// looked at (see Chat.waiting).
export const waitingSignals = (chat: Chat): KeptSignal[] => [
  ...waitingMessages(chat).flatMap(stillToSend),
  ...(chat.pins.sending ?? []).map(pinSignal),
  ...seenSignals(chat.telling),
];
