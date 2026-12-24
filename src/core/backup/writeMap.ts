import { FILE_CHUNK } from '../history/config.ts';
import { type MapList, mapStore } from '../map/mapStore.ts';
import type { createBackupWriter } from './createBackupWriter.ts';
import { RecordType } from './RecordType.ts';
import type { MapPieceRecord, MapRecord } from './types.ts';

// The saved map, `list` as it was when the backup began: each piece as saved. One removed meanwhile is left out: the
// map downloads it again when needed.
export const writeMap = async (
  writer: Awaited<ReturnType<typeof createBackupWriter>>,
  list: MapList,
  onWork: (work: number) => void,
  signal: AbortSignal,
) => {
  const record: MapRecord = list.build ? { build: list.build } : {};

  await writer.json(RecordType.Map, record);

  for (const [name, { id, build, seen, size, keep }] of Object.entries(list.pieces)) {
    const bytes = await mapStore.saved(id);

    signal.throwIfAborted();

    if (bytes) {
      const piece: MapPieceRecord = { name, build, seen, size: bytes.length, ...(keep ? { keep: true } : {}) };

      await writer.json(RecordType.MapPiece, piece);

      for (let at = 0; at < bytes.length; at += FILE_CHUNK) {
        await writer.record(RecordType.Chunk, bytes.slice(at, at + FILE_CHUNK));
      }
    }

    onWork(size);
  }
};
