import { MOVE_ROWS, MOVE_UNIT } from './config.ts';
import { type Change, ChangeType, type Engine, ValueName } from './engineTypes.ts';
import { fileStore } from './fileStore.ts';
import { StoreKind } from './StoreKind.ts';

const VALUE_NAMES = Object.values(ValueName).filter((value): value is ValueName => typeof value === 'number');

// Copies everything saved in `from` (IndexedDB) into `to` (SQLite): the rows table by table (from nothing each time,
// so `to` ends up the same as `from` even if `from` changed since an earlier try), then the map pieces, and the
// files' pieces one by one into their files (see fileStore), skipping those an earlier try already copied (they
// never change: a changed file is new content). Stops between
// pieces when `signal` is aborted; what is copied stays for the next try. Reports progress as `done` of `total`
// (mostly the files' bytes).
export const moveData = async (
  from: Engine,
  to: Engine,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
) => {
  const chats = await from.chats();
  const blobs = await from.blobs();
  const mapIds = await from.mapPieceIds();
  const total = blobs.reduce((sum, blob) => sum + blob.size, 0) + (chats.length + mapIds.length + 1) * MOVE_UNIT;
  let done = 0;

  const step = (amount: number) => {
    signal.throwIfAborted();
    done += amount;
    onProgress(done, total);
  };

  const values: Change[] = [];

  for (const name of VALUE_NAMES) {
    const value = await from.value(name);

    if (value !== null) {
      values.push({ type: ChangeType.SetValue, name, value });
    }
  }

  await to.write([{ type: ChangeType.ClearRows }, ...values]);
  step(MOVE_UNIT);

  for (const chat of chats) {
    const rows = await from.messages(chat);

    for (let start = 0; start < rows.length; start += MOVE_ROWS) {
      await to.write([{ type: ChangeType.PutMessages, chat, rows: rows.slice(start, start + MOVE_ROWS) }]);
    }

    step(MOVE_UNIT);
  }

  await to.write([
    ...(await from.attachments()).map((attachment): Change => ({ type: ChangeType.Attach, attachment })),
    ...blobs.map((blob): Change => ({ type: ChangeType.PutBlob, blob })),
  ]);

  const had = new Set(await to.mapPieceIds());
  const keep = new Set(mapIds);

  for (const id of mapIds) {
    const bytes = had.has(id) ? null : await from.mapPiece(id);

    if (bytes) {
      await to.write([{ type: ChangeType.PutMapPiece, id, bytes }]);
    }

    step(MOVE_UNIT);
  }

  await to.write([{ type: ChangeType.DeleteMapPieces, ids: [...had].filter(id => !keep.has(id)) }]);

  const ids = new Set(blobs.map(blob => blob.id));

  // Content an earlier try copied whose message is gone since.
  await fileStore.remove((await fileStore.owners(StoreKind.Sqlite)).filter(id => !ids.has(id)), StoreKind.Sqlite);

  for (const { id: blob, size, count } of blobs) {
    const shape = { blob, size, count };
    const first = await fileStore.have(shape, StoreKind.Sqlite);

    step(Math.min(size, first * (size / Math.max(1, count))));

    for (let n = first; n < count; n += 1) {
      step(await fileStore.copy(shape, n));
    }
  }
};
