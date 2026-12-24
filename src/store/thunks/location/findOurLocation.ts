import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageIndex } from '../../../core/chat/messageIndex.ts';
import { type LocationMessage, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';

// One of our locations in conversation `key`, if it is still there.
export const findOurLocation = (key: string, id: string): AppThunk<LocationMessage | undefined> => (
  _dispatch,
  getState,
) => {
  const list = chatOf(getState().chat, key).messages;
  const message = list?.[messageIndex(list, id)];

  return message?.kind === MessageKind.Location && message.from === MessageAuthor.Me ? message : undefined;
};
