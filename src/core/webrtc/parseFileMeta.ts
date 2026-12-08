import { type MediaNote, NoteType } from '../chat/types.ts';
import { isMessageText } from '../chat/isMessageText.ts';
import { parseReplyTo } from '../chat/parseReplyTo.ts';
import { MAX_FILE_NAME_CHARS, MAX_MIME_CHARS } from './config.ts';
import type { FileMeta } from './types.ts';

// A voice message longer than a day, or a waveform with more bars than we draw, is not from this app.
const MAX_NOTE_MS = 24 * 60 * 60 * 1000;
const MAX_WAVE_BARS = 64;
const MAX_WAVE_LEVEL = 31;
// A file's fingerprint: SHA-256 in hex.
const FINGERPRINT = /^[0-9a-f]{64}$/;

const isLevel = (value: unknown) => Number.isInteger(value) && (value as number) >= 0
  && (value as number) <= MAX_WAVE_LEVEL;

// Keeps only a well-formed note; anything else is dropped and the file shows as a plain file.
const parseNote = (note: unknown): MediaNote | undefined => {
  if (!note || typeof note !== 'object') {
    return undefined;
  }

  const { type, duration, wave } = note as Partial<MediaNote>;
  const valid = (type === NoteType.Voice || type === NoteType.Video)
    && typeof duration === 'number'
    && Number.isFinite(duration)
    && duration >= 0
    && duration <= MAX_NOTE_MS
    && (wave === undefined || (Array.isArray(wave) && wave.length <= MAX_WAVE_BARS && wave.every(isLevel)));

  return valid ? { type, duration, ...(wave ? { wave } : {}) } : undefined;
};

// Validates the first message of a file channel.
export const parseFileMeta = (data: unknown): FileMeta | null => {
  if (typeof data !== 'string') {
    return null;
  }

  try {
    const meta = JSON.parse(data) as Partial<FileMeta>;
    const valid = typeof meta.id === 'string'
      && typeof meta.name === 'string'
      && meta.name.length <= MAX_FILE_NAME_CHARS
      // A whole number of bytes: a size like Infinity would never finish.
      && Number.isSafeInteger(meta.size)
      && (meta.size ?? -1) >= 0
      && typeof meta.mime === 'string'
      && meta.mime.length <= MAX_MIME_CHARS
      // Zipped: how many bytes come (without it the data couldn't be read, so the file is refused).
      && (meta.packed === undefined || (Number.isSafeInteger(meta.packed) && meta.packed > 0))
      // Like a text: ours never sends one too long or of only spaces (see sendFiles).
      && (meta.caption === undefined || isMessageText(meta.caption))
      // Required: the bytes wait for our answer to it.
      && typeof meta.hash === 'string' && FINGERPRINT.test(meta.hash);

    if (!valid) {
      return null;
    }

    const note = parseNote(meta.note);
    const { id, name, size, mime, caption, packed, waited, hash } = meta as FileMeta;
    const replyTo = parseReplyTo(meta.replyTo);
    const delay = typeof waited === 'number' && Number.isFinite(waited) && waited > 0 ? waited : 0;

    return {
      id,
      name,
      size,
      mime,
      ...(note ? { note } : {}),
      // Voice and video messages show none.
      ...(caption === undefined || note ? {} : { caption }),
      ...(packed ? { packed } : {}),
      ...(delay ? { waited: delay } : {}),
      ...(replyTo === undefined ? {} : { replyTo }),
      hash,
    };
  } catch {
    return null;
  }
};
