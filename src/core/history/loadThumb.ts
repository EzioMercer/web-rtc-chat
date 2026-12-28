import { THUMB_MAX_BYTES } from '../media/config.ts';
import { makeThumb } from '../media/thumb/makeThumb.ts';
import { data } from '../storage/data.ts';
import { ChangeType } from '../storage/engineTypes.ts';
import { fileIndex } from './fileIndex.ts';
import { fileWrites } from './fileWrites.ts';
import { loadFileBlob } from './loadFileBlob.ts';
import { memoryFileKey } from './memoryFileKey.ts';

type Pictured = { id: string; size: number; mime: string };

// Those this browser couldn't make this session: not tried again until the next one.
const failed = new Set<string>();
// Made one after another: each reads a whole file.
let making: Promise<unknown> = Promise.resolve();

const make = async (chat: string, file: Pictured): Promise<Blob | null> => {
  const key = memoryFileKey(chat, file.id);
  const whole = await loadFileBlob(chat, file);

  try {
    return await makeThumb(new Blob([whole], { type: file.mime }));
  } catch (err) {
    console.warn('No small picture could be made', err);
    failed.add(key);

    return null;
  }
};

// Behind its file, which may still be being saved, or be deleted by then (see fileWrites). One that isn't saved at all
// (a temporary identity) has no row, and its small picture isn't saved either.
const save = (chat: string, id: string, thumb: Blob) => fileWrites(async () => {
  const content = fileIndex.of(chat, id)?.id;

  if (content !== undefined) {
    const bytes = new Uint8Array(await thumb.arrayBuffer());

    await data.write([{ type: ChangeType.PutThumb, blob: content, bytes }]);
  }
});

// The small picture of a photo or video in chat `chat`: made when it is first wanted, then saved, encrypted, as long as
// its file is, so the file needn't be read again. Null when there is none: the file is too big for it
// (THUMB_MAX_BYTES), this browser can't show it, or `signal` came before its turn. Rejects when the file isn't on this
// device.
export const loadThumb = async (chat: string, file: Pictured, signal: AbortSignal): Promise<Blob | null> => {
  const content = fileIndex.of(chat, file.id)?.id;
  const saved = content === undefined ? null : await data.thumb(content);

  if (saved) {
    return new Blob([saved], { type: 'image/jpeg' });
  }

  if (file.size > THUMB_MAX_BYTES || failed.has(memoryFileKey(chat, file.id))) {
    return null;
  }

  const made = making.then(() => (signal.aborted ? null : make(chat, file)));

  making = made.catch(() => undefined);

  const thumb = await made;

  if (thumb) {
    save(chat, file.id, thumb).catch((err: unknown) => console.warn('A small picture could not be saved', err));
  }

  return thumb;
};
