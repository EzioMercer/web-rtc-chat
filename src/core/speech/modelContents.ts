import { ValueName } from '../storage/engineTypes.ts';
import { readValue } from '../storage/readValue.ts';
import type { SavedModels } from './types.ts';

// The saved contents that are the speech engine's files (see speechModels): no message names them, so they aren't lost
// ones (see removeLostContent).
export const modelContents = async (): Promise<string[]> => {
  const saved = await readValue<SavedModels>(ValueName.SpeechModels);

  return Object.values(saved?.files ?? {}).map(({ id }) => id);
};
