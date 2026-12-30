import { spokenOf } from '../../../core/chat/spokenOf.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { WriteOut } from '../../../core/settings/types.ts';
import { memorySpeech } from '../../../core/speech/memorySpeech.ts';
import { speechPool } from '../../../core/speech/speechPool.ts';
import { data } from '../../../core/storage/data.ts';
import { ChangeType } from '../../../core/storage/engineTypes.ts';
import { speechWritten } from '../../chat/chatSlice.ts';
import { speechChosen } from '../../settings/settingsSlice.ts';
import { captionsCleared, textsChanged } from '../../speech/speechSlice.ts';
import type { AppThunk } from '../../store.ts';
import { filmWritings } from './filmWritings.ts';

// Deletes the texts of all voice messages, and all captions, and stops writing them out by itself: else they would all
// come back at once.
export const deleteTexts = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  dispatch(speechChosen({ writeOut: WriteOut.Off }));
  speechPool.stopIdleWork();
  filmWritings.controls.forEach(control => control.abort());
  filmWritings.begun.clear();

  if (isSaving()) {
    await data.write([{ type: ChangeType.ClearSpeech }]);
  }

  memorySpeech.clear();
  dispatch(speechWritten({
    files: Object.entries(getState().chat).flatMap(([chat, { messages }]) => (
      messages.filter(spokenOf).map(({ id }) => ({ chat, id }))
    )),
    speech: null,
  }));
  dispatch(captionsCleared());
  dispatch(textsChanged());
};
