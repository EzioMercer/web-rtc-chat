import { type Message, MessageAuthor } from '../../../core/chat/types.ts';
import { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { MessageAction } from '../MessageMenu/MessageAction.ts';
import { messageActions } from './messageActions.ts';

// Whether deleting a message offers "Delete for everyone": ours that may have reached them (not one that only Don't
// send can hold back, as it never left), at any time, while they can be told (not blocked, and never in Notes). Never
// theirs.
export const deletesForEveryone = (message: Message, chat: ChatReach) => chat === ChatReach.Everyone
  && message.from === MessageAuthor.Me
  && messageActions(message, chat).includes(MessageAction.Delete);
