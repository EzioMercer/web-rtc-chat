import { speechModels } from '../../../core/speech/speechModels.ts';
import { modelsRead } from '../../speech/speechSlice.ts';
import type { AppThunk } from '../../store.ts';

// Shows which of the speech engine's files are on this device, and what there is to download, as last heard. Resolves
// to the names of those here.
export const readModels = (): AppThunk<Promise<ReadonlySet<string>>> => async (dispatch) => {
  const files = await speechModels.here();
  const here = Object.fromEntries(Object.entries(files).map(([name, { size }]) => [name, size]));

  dispatch(modelsRead({ here, list: await speechModels.known() }));

  return new Set(Object.keys(here));
};
