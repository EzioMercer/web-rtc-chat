import { HELPER_FILES } from '../../../core/speech/config.ts';
import { speechModels } from '../../../core/speech/speechModels.ts';
import { keepSpeechFiles } from '../../../core/worker/keepSpeechFiles.ts';
import type { AppThunk } from '../../store.ts';
import { downloads } from './downloads.ts';
import { readModels } from './readModels.ts';

// Deletes a language's file from this device, or stops it coming; with the last one goes what all of them need. The
// texts stay.
export const deleteSpeechLanguage = (name: string): AppThunk<Promise<void>> => async (dispatch) => {
  downloads.get(name)?.stop();
  await speechModels.remove(name);

  const rest = Object.keys(await speechModels.here()).filter(one => !HELPER_FILES.includes(one));

  if (!rest.length && !downloads.size) {
    for (const helper of HELPER_FILES) {
      await speechModels.remove(helper);
    }

    keepSpeechFiles(false);
  }

  await dispatch(readModels());
};
