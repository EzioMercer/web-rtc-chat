import { MOVE_ROWS } from './config.ts';
import { type Change, ChangeType, type Engine, ValueName } from './engineTypes.ts';

const VALUE_NAMES = Object.values(ValueName).filter((value): value is ValueName => typeof value === 'number');

// Copies the rows saved in `from` (IndexedDB) into `to` (SQLite), table by table (from nothing each time, so `to`
// ends up the same as `from` even if `from` changed since an earlier try), then the map pieces, skipping those an
// earlier try copied. The files' content follows in the background (see moveFiles). Stops between steps when
// `signal` is aborted; what is copied stays for the next try. Reports progress as `done` of `total` steps.
export const moveData = async (
  from: Engine,
  to: Engine,
  onProgress: (done: number, total: number) => void,
  signal: AbortSignal,
) => {
  const chats = await from.chats();
  const blobs = await from.blobs();
  const mapIds = await from.mapPieceIds();
  const total = chats.length + mapIds.length + 1;
  let done = 0;

  const step = () => {
    signal.throwIfAborted();
    done += 1;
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
  step();

  for (const chat of chats) {
    const rows = await from.messages(chat);

    for (let start = 0; start < rows.length; start += MOVE_ROWS) {
      await to.write([{ type: ChangeType.PutMessages, chat, rows: rows.slice(start, start + MOVE_ROWS) }]);
    }

    step();
  }

  await to.write([
    ...(await from.chatInfo()).map(({ chat, data }): Change => ({ type: ChangeType.SetChatInfo, chat, data })),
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

    step();
  }

  await to.write([{ type: ChangeType.DeleteMapPieces, ids: [...had].filter(id => !keep.has(id)) }]);
};
