import { stillToSend } from '../../core/chat/stillToSend.ts';
import type { Chat } from '../../core/chat/types.ts';
import { waitingMessages } from './waitingMessages.ts';

// Whether something of a chat waits for a connection, enough to open one for it: anything of its messages (see
// stillToSend) or a change of the shared pins. Which of theirs we have seen isn't: it goes with the next connection.
// Only the waiting list is looked at.
export const hasToSend = (chat: Chat): boolean => Boolean(chat.pins.sending?.length)
  || waitingMessages(chat).some(message => stillToSend(message).length > 0);
