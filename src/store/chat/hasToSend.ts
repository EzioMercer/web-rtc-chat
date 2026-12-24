import { stillToSend } from '../../core/chat/stillToSend.ts';
import type { ChatState } from '../../core/chat/types.ts';
import { waitingMessages } from './waitingMessages.ts';

// Whether something of chat `key` waits for a connection, enough to open one for it: anything of its messages (see
// stillToSend) or a change of the shared pins. Which of theirs we have seen isn't: it goes with the next connection.
// Only the waiting list is looked at.
export const hasToSend = (chat: ChatState, key: string): boolean => Boolean(chat.pins[key]?.sending?.length)
  || waitingMessages(chat, key).some(message => stillToSend(message).length > 0);
