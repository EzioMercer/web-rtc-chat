import { ifReady } from '../../../utils/ifReady.ts';
import { Outlook } from './Outlook.ts';
import { previewSmaller } from './previewSmaller.ts';
import { smallerPhoto } from './smallerPhoto.ts';
import type { Smaller } from './types.ts';

// What is there now of a chosen file sent smaller, without waiting: its copy, null when it goes as it is, or undefined
// while its copy is still to be made (see finishSmaller).
export const copyIfMade = async (file: File): Promise<Smaller | null | undefined> => {
  const preview = await ifReady(previewSmaller(file));

  if (!preview || preview.outlook === Outlook.Later) {
    return undefined;
  }

  return preview.outlook === Outlook.Made ? smallerPhoto(file).done : null;
};
