import { type Message, MessageAuthor } from '../../../core/chat/types.ts';
import { ChatReach } from '../../../store/contacts/ChatReach.ts';
import { MessageAction } from '../MessageMenu/MessageAction.ts';
import { messageActions } from './messageActions.ts';

// Whether deleting a message offers "Delete for everyone": ours that may have reached them (not one that only Don't
// send can hold back, as it never left), and theirs only while they let us (`theirsToo`, see letsDelete), at any time,
// while they can be told (not blocked, and never in Notes).
export const deletesForEveryone = (message: Message, chat: ChatReach, theirsToo: boolean) => (
  chat === ChatReach.Everyone
  && (message.from === MessageAuthor.Me || (theirsToo && message.from === MessageAuthor.Peer))
  && messageActions(message, chat).includes(MessageAction.Delete)
);
