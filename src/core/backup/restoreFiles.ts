import type { FileRef } from '../history/contentArrivals.ts';
import { dropAwaited } from '../history/dropAwaited.ts';
import { fileIndex } from '../history/fileIndex.ts';
import { restores } from '../history/restores.ts';
import { AppError } from '../i18n/AppError.ts';
import { DAMAGED } from './config.ts';
import type { RecordReader } from './createRecordReader.ts';
import { readParts } from './readParts.ts';
import { RecordType } from './RecordType.ts';
import { restoreContent } from './restoreContent.ts';
import { restoreMap } from './restoreMap.ts';

type Options = {
  // The saved map is wanted too.
  map: boolean;
  // A file's type, for one kept in memory (see keepRestored).
  typeOf: (file: FileRef) => string;
  // Bytes brought so far (also of files that weren't wanted any more).
  onProgress: (done: number) => void;
  // The backup never had the content of these files.
  onLost: (files: FileRef[]) => void;
  signal: AbortSignal;
};

// Restores the files of backup `backup`, whose text is here, from `records`, read up to the end of the text: the
// contents still to come (see restores), one after another, while the app is used, then its saved map if it is wanted.
// A file is here whole or not at all, so it can stop at any moment; what is missing then comes when the same backup is
// chosen again. A damaged file is left out and the rest still comes; it throws at the end, or at once where the file
// can't be read on.
export const restoreFiles = async (
  records: RecordReader,
  backup: string,
  { map: withMap, typeOf, onProgress, onLost, signal }: Options,
) => {
  // Each wanted content's ids here (see Restore): more than one when the same backup was restored twice.
  const wanted = new Map<number, string[]>();

  restores.get(backup)?.contents.forEach(([id, blob]) => wanted.set(id, [...wanted.get(id) ?? [], blob]));

  // Those not passed yet.
  const left = new Set(wanted.keys());
  const map = withMap ? restoreMap() : null;

  // One that came another way meanwhile, or whose messages were all deleted, isn't wanted any more.
  const rowOf = (id: number) => wanted.get(id)?.map(fileIndex.toCome).find(row => row !== undefined);

  const parts = readParts(records, {
    content: id => rowOf(id) !== undefined,
    mapPiece: () => map !== null,
  });
  // The content being read: null once it is damaged or not wanted any more, and the rest of it is stepped over.
  let content: ReturnType<typeof restoreContent> | null = null;
  // The pieces being read are the map's.
  let inMap = false;
  let done = 0;
  let damaged = false;

  // A damaged content only costs its own files; anything else ends the restore.
  const survive = (err: unknown) => {
    if (!(err instanceof AppError) || err.text.key !== DAMAGED) {
      throw err;
    }

    damaged = true;
    content = null;
  };

  // The content or map piece before what comes next is over.
  const finish = async () => {
    await content?.finish().catch(survive);
    content = null;
    await map?.finish();
    inMap = false;
  };

  const add = async (bytes: Promise<Uint8Array<ArrayBuffer>>) => {
    await content?.add(bytes).catch(survive);

    if (content?.whole()) {
      await finish();
    }

    if (inMap) {
      map?.add(await bytes);
    }

    done += await bytes.then(({ length }) => length, () => 0);
    onProgress(done);
  };

  try {
    for (let part = await parts.next(); part; part = await parts.next()) {
      signal.throwIfAborted();

      if (part.type === RecordType.Chunk) {
        await (part.bytes && add(part.bytes));
        continue;
      }

      // It couldn't be read when the backup was made, maybe halfway: what came of it goes, nothing here is damaged.
      if (part.type === RecordType.Lost) {
        content?.cancel();
        content = null;
      }

      await finish();

      // Nothing more is wanted of the file. What was damaged in it is still told, below.
      if (!left.size && !map) {
        break;
      }

      if (part.type === RecordType.Content) {
        const row = part.wanted ? rowOf(part.id) : undefined;

        left.delete(part.id);
        content = row ? restoreContent(row, typeOf) : null;
      } else if (part.type === RecordType.Lost) {
        left.delete(part.id);

        for (const blob of wanted.get(part.id) ?? []) {
          onLost(await dropAwaited(blob));
        }
      } else if (part.type === RecordType.Map) {
        await map?.build(part.build);
      } else if (part.type === RecordType.MapPiece) {
        map?.start(part.piece);
        inMap = true;
      }
    }

    await finish();
  } finally {
    // Stopped halfway through one.
    (content as ReturnType<typeof restoreContent> | null)?.cancel();
    records.cancel();
  }

  if (damaged) {
    throw new AppError(DAMAGED);
  }
};
