import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { editedOf } from '../../../core/chat/editedOf.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import type { Answer } from '../../../core/chat/Answer.ts';
import { canReply } from '../../chat/canReply.ts';
import type { AppThunk } from '../../store.ts';
import { replyEnded } from '../../ui/uiSlice.ts';
import { findMessage } from './findMessage.ts';

// What our next message in `key` answers, if a message was chosen and can still be answered (it may have been deleted
// meanwhile), with the part of it chosen while those words are still there, and its edit number now. Whatever we send
// next takes it: a text, a file, a recording or a location.
export const takeReply = (key: string): AppThunk<Answer> => (dispatch, getState) => {
  const replying = getState().ui.replying[key];

  if (replying === undefined) {
    return {};
  }

  dispatch(replyEnded(key));

  const message = dispatch(findMessage(key, replying.id));

  if (!message || !canReply(message)) {
    return {};
  }

  const { part } = replying;
  const version = editedOf(message);

  return {
    replyTo: replying.id,
    ...(part && fitsPart(textOf(message), part) ? { part } : {}),
    ...(version ? { version } : {}),
  };
};
