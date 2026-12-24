import type { Chat } from '../../core/chat/types.ts';
import { ControlType } from '../../core/webrtc/types.ts';
import { waitingSignals } from './waitingSignals.ts';

// Whether something of a chat waits for a connection, enough to open one for it: anything still to send (see
// waitingSignals) but which of theirs we have seen, which goes with the next connection.
export const hasToSend = (chat: Chat): boolean => waitingSignals(chat).some(({ t }) => t !== ControlType.Seen);
