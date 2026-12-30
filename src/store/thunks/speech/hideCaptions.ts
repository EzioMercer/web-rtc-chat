import { captionsHidden } from '../../speech/speechSlice.ts';
import type { NoteRef } from '../../speech/types.ts';
import type { AppThunk } from '../../store.ts';
import { filmWritings } from './filmWritings.ts';
import { noteKey } from './noteKey.ts';

// Turns the captions of a video or sound off, and stops writing them out; turned on again, it goes on from there.
export const hideCaptions = (note: NoteRef): AppThunk => (dispatch) => {
  const key = noteKey(note);

  filmWritings.controls.get(key)?.abort();
  dispatch(captionsHidden(key));
};
