import { MOVE_ROWS, MOVE_THUMBS } from './config.ts';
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
    // A page at a time, so a long chat is never in memory whole.
    for (let rows = await from.messagesAfter(chat, null, MOVE_ROWS); rows.length;) {
      await to.write([{ type: ChangeType.PutMessages, chat, rows }]);
      rows = rows.length < MOVE_ROWS ? [] : await from.messagesAfter(chat, rows[rows.length - 1].pos, MOVE_ROWS);
    }

    step();
  }

  await to.write([
    ...(await from.chatInfo()).map(({ chat, data }): Change => ({ type: ChangeType.SetChatInfo, chat, data })),
    ...(await from.attachments()).map(({ chat, message, blob }): Change => ({
      type: ChangeType.Attach,
      attachment: { chat, message, blob },
    })),
    ...blobs.map((blob): Change => ({ type: ChangeType.PutBlob, blob })),
  ]);

  for (let i = 0; i < blobs.length; i += MOVE_THUMBS) {
    const group = blobs.slice(i, i + MOVE_THUMBS);
    const thumbs = await Promise.all(group.map(({ id }) => from.thumb(id)));

    signal.throwIfAborted();
    await to.write(thumbs.flatMap((bytes, n): Change[] => (bytes
      ? [{ type: ChangeType.PutThumb, blob: group[n].id, bytes }]
      : [])));
  }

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
