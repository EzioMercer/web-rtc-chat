import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { spokenOf } from '../../../core/chat/spokenOf.ts';
import { fileIndex } from '../../../core/history/fileIndex.ts';
import { SpeechState } from '../../../core/speech/SpeechState.ts';
import { unpackSpeech } from '../../../core/speech/unpackSpeech.ts';
import { data } from '../../../core/storage/data.ts';
import { captionsShown } from '../../speech/speechSlice.ts';
import type { NoteRef } from '../../speech/types.ts';
import type { AppThunk } from '../../store.ts';
import { noteKey } from './noteKey.ts';
import { showText } from './showText.ts';

// Turns the captions of a video or sound on. Its text is written out first if there is none (see showText).
export const showCaptions = (note: NoteRef): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const key = noteKey(note);
  const message = messageById(chatOf(getState().chat, note.chat).messages, note.id);
  const content = message ? undefined : fileIndex.of(note.chat, note.id);
  const row = content && await data.speech(content.id);
  const speech = (message && spokenOf(message))
    ?? (row?.state === SpeechState.Written ? unpackSpeech(row.data) : null);

  dispatch(captionsShown({ key, captions: { speech } }));

  if (!speech) {
    await dispatch(showText(note));
  }
};
