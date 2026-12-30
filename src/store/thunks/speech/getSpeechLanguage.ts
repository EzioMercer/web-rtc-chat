import { HELPER_FILES } from '../../../core/speech/config.ts';
import type { AppThunk } from '../../store.ts';
import { downloadFiles } from './downloadFiles.ts';
import { watchSpeech } from './watchSpeech.ts';
import { writeOut } from './writeOut.ts';

// Downloads a language's file, chosen in Settings, and what every language needs.
export const getSpeechLanguage = (name: string): AppThunk<Promise<void>> => async (dispatch) => {
  dispatch(watchSpeech());
  await dispatch(downloadFiles([...HELPER_FILES, name]));
  void dispatch(writeOut());
};
