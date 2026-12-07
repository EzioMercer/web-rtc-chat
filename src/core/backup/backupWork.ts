import { contentKey } from './contentKey.ts';
import type { BackupSource } from './writeBackup.ts';

// How much there is to write, in bytes before encryption: what the progress bar counts. Content several files use
// counts once; `mapBytes`: the saved map's size, when it goes in.
export const backupWork = (source: BackupSource, mapBytes = 0) => {
  const contents = new Map<string, number>();
  const text = source.choices.reduce((sum, { id, media }) => {
    const scan = source.scans[id];

    if (media) {
      scan?.files.forEach(file => contents.set(contentKey(id, file.id), file.size));
    }

    return sum + (scan?.text ?? 0);
  }, 0);

  return text + [...contents.values()].reduce((sum, size) => sum + size, 0) + (source.map ? mapBytes : 0);
};
