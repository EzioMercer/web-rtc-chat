import type { MapList } from '../map/mapStore.ts';
import type { ByteSink } from '../download/ByteSink.ts';
import type { CollectedBackup } from './collectBackup.ts';
import { createBackupWriter } from './createBackupWriter.ts';
import { RecordType } from './RecordType.ts';
import type { EndRecord } from './types.ts';
import { writeContents } from './writeContents.ts';
import { writeMap } from './writeMap.ts';
import { writeText } from './writeText.ts';

// Writes a backup to `sink`, locked with `password`: all the text first (see writeText), so a restore can open the app
// as soon as it has read it, then the files' contents, the saved map if chosen, and the end. Reports progress as the
// work done of `backupWork`. Resolves with how many files' contents couldn't be read and
// aren't in it.
export const writeBackup = async (
  sink: ByteSink,
  password: string,
  backup: CollectedBackup,
  map: MapList | null,
  onProgress: (done: number) => void,
  signal: AbortSignal,
): Promise<number> => {
  const writer = await createBackupWriter(sink, password);
  const mapBytes = map ? Object.values(map.pieces).reduce((sum, piece) => sum + piece.size, 0) : undefined;
  let done = 0;

  const onWork = (work: number) => {
    done += work;
    onProgress(done);
  };

  await writeText(writer, backup, mapBytes, onWork, signal);

  const lost = await writeContents(writer, backup.contents, onWork, signal);

  if (map) {
    await writeMap(writer, map, onWork, signal);
  }

  const end: EndRecord = { records: writer.count() };

  await writer.json(RecordType.End, end);
  signal.throwIfAborted();
  await sink.close();

  return lost;
};
