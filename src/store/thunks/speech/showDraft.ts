import type { Speech, TimeRange } from '../../../core/speech/types.ts';
import { captionsGrown } from '../../speech/speechSlice.ts';
import type { AppThunk } from '../../store.ts';

// A film's text grows several times a second; its captions are cut anew each time.
const EVERY_MS = 1_000;

// Shows the captions of a film as its text grows.
export const showDraft = (key: string): AppThunk<(speech: Speech, written: TimeRange[]) => void> => (dispatch) => {
  let shown = -Infinity;

  return (speech, written) => {
    const time = performance.now();

    if (time - shown >= EVERY_MS) {
      shown = time;
      dispatch(captionsGrown({ key, captions: { speech, written } }));
    }
  };
};
