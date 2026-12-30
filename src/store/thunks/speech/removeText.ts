import { SpeechState } from '../../../core/speech/SpeechState.ts';
import { workMoved } from '../../speech/speechSlice.ts';
import type { NoteRef } from '../../speech/types.ts';
import type { AppThunk } from '../../store.ts';
import { keepSpeech } from './keepSpeech.ts';
import { noteKey } from './noteKey.ts';

// Takes a message's text, or its captions, away. It isn't written out by itself again, only when asked for (see
// showText).
export const removeText = (note: NoteRef): AppThunk<Promise<void>> => async (dispatch) => {
  dispatch(workMoved({ key: noteKey(note), work: null }));
  await dispatch(keepSpeech(note, { state: SpeechState.Removed }));
};
