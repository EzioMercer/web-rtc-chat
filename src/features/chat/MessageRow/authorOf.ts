import { NOTES_KEY } from '../../../core/chat/config.ts';
import { MessageAuthor } from '../../../core/chat/types.ts';
import type { Translate } from '../../../core/i18n/types.ts';
import type { ShownMessage } from './types.ts';

// Who wrote a message of chat `convKey`, as it is said before it: null for the app's own notes and in Notes, where
// everything is ours.
export const authorOf = (t: Translate, convKey: string, message: ShownMessage, peerName: string) => {
  if (message.from === MessageAuthor.System || convKey === NOTES_KEY) {
    return null;
  }

  return message.from === MessageAuthor.Me ? t('quote.you') : peerName;
};
