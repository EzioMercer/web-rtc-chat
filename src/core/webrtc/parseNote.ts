import { type MediaNote, NoteType } from '../chat/types.ts';

// A voice message longer than a day, or a waveform with more bars than we draw, is not from this app.
const MAX_NOTE_MS = 24 * 60 * 60 * 1000;
const MAX_WAVE_BARS = 64;
const MAX_WAVE_LEVEL = 31;

const isLevel = (value: unknown) => Number.isInteger(value) && (value as number) >= 0
  && (value as number) <= MAX_WAVE_LEVEL;

// A file's voice or video note (see FileOfferSignal), only when well-formed; anything else is dropped and the file
// shows as a plain file.
export const parseNote = (note: unknown): MediaNote | undefined => {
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
