import { isSaving } from '../../../core/history/isSaving.ts';
import { ValueName } from '../../../core/storage/engineTypes.ts';
import { readValue } from '../../../core/storage/readValue.ts';
import type { AppThunk } from '../../store.ts';
import { speechFile } from './speechFile.ts';

// With each start, once the texts of voice messages were used on this device: they are written out by themselves again
// (see watchSpeech). For anyone else nothing of it is loaded.
export const startSpeech = (): AppThunk<Promise<void>> => async (dispatch) => {
  try {
    if (isSaving() && await readValue(ValueName.SpeechModels)) {
      dispatch((await speechFile.load()).watchSpeech());
    }
  } catch (err) {
    console.warn('Voice messages are not written out by themselves', err);
  }
};
