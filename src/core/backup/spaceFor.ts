import { fileIndex } from '../history/fileIndex.ts';
import type { ChosenChats } from './chooseChats.ts';
import type { BackupText } from './readText.ts';

// Saved messages aren't zipped like those in a backup: they take about this many times more room.
const TEXT_GROWTH = 5;

// About how much more this device needs to hold what is restored: the text (`textBytes` of the file), the contents it
// doesn't have yet, and the saved map.
export const spaceFor = (
  { info, contents }: BackupText,
  chosen: ChosenChats,
  textBytes: number,
): number => [...chosen.contents.keys()].reduce((sum, number) => {
  const content = contents.get(number);

  return sum + (content && !fileIndex.find(content.hash, content.size) ? content.size : 0);
}, textBytes * TEXT_GROWTH + (info.map ?? 0));
