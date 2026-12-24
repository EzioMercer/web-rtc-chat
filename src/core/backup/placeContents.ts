import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { FILE_CHUNK } from '../history/config.ts';
import type { FileRef } from '../history/contentArrivals.ts';
import { fileIndex } from '../history/fileIndex.ts';
import type { BlobRow } from '../storage/engineTypes.ts';
import type { ChosenChats } from './chooseChats.ts';
import type { BackupContent } from './types.ts';

export type PlacedContent = {
  // Its number in the backup.
  number: number;
  row: BlobRow;
  files: FileRef[];
  // This device has it already (then `row` is the one it has); an empty file needs nothing more either.
  here: boolean;
};

// Where the content of each restored file is on this device: the one it has already (from any chat: content is kept
// once), or a new row, whose bytes come from the backup after the text (see restoreFiles).
export const placeContents = (chosen: ChosenChats['contents'], contents: Map<number, BackupContent>) => (
  [...chosen].map(([number, files]): PlacedContent => {
    const { size, hash } = contents.get(number) as BackupContent;
    const known = fileIndex.find(hash, size);

    return {
      number,
      row: known ?? { id: bytesToB64(randomBytes(12)), size, count: Math.ceil(size / FILE_CHUNK), hash },
      files,
      here: known !== undefined || size === 0,
    };
  })
);
