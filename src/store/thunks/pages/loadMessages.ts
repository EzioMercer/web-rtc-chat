import { messageById } from '../../../core/chat/messageById.ts';
import { data } from '../../../core/storage/data.ts';
import { placedMessages } from '../../../core/history/placedMessages.ts';
import type { AppThunk } from '../../store.ts';
import { readSaved } from './readSaved.ts';

// Makes sure these messages of chat `key` are loaded if they are saved, each on its own (see ChatState.gaps): an old
// one may not be (a copy they send again, the message a reply answers, the replies of one being deleted). A chat
// that is loaded whole reads nothing.
export const loadMessages = (key: string, ids: (string | undefined)[]): AppThunk<Promise<void>> => (
  dispatch,
  getState,
) => {
  const { conversations, gaps } = getState().chat;
  const missing = [...new Set(ids)].filter((id): id is string => typeof id === 'string' && id !== ''
    && !messageById(conversations[key], id));

  if (!missing.length || !gaps[key]?.length) {
    return Promise.resolve();
  }

  return dispatch(readSaved(key, async () => placedMessages(await data.messagesById(key, missing))
    .map(row => ({ rows: [row] }))));
};
