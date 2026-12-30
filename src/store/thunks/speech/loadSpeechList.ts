import { speechModels } from '../../../core/speech/speechModels.ts';
import type { AppThunk } from '../../store.ts';
import { readModels } from './readModels.ts';

// Shows what there is to download, asked for anew when the list we have is old (see speechModels.list): first what is
// known, then what comes. Rejects when there is none.
export const loadSpeechList = (): AppThunk<Promise<void>> => async (dispatch) => {
  await dispatch(readModels());
  await speechModels.list();
  await dispatch(readModels());
};
