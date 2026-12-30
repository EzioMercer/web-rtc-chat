import { AppError } from '../../../core/i18n/AppError.ts';
import { loadFileBlob } from '../../../core/history/loadFileBlob.ts';
import { openContent } from '../../../core/history/openContent.ts';
import { WHOLE_SOUND_BYTES } from '../../../core/speech/config.ts';
import { filmSound } from '../../../core/speech/filmSound.ts';
import { readSound } from '../../../core/speech/readSound.ts';
import type { SoundPiece } from '../../../core/speech/types.ts';

// A message's sound, to be written out: of a recording (a voice or round video message) all at once, of any other file
// a minute at a time (see openSound). One that can't be opened so is read whole, if it isn't too big for that.
export const piecesOf = async (
  chat: string,
  file: { id: string; size: number; mime: string },
  recording: boolean,
): Promise<SoundPiece[]> => {
  const whole = [{ from: 0, read: async () => readSound(await loadFileBlob(chat, file)) }];

  if (recording) {
    return whole;
  }

  const { openSound } = await filmSound.load();
  const pieces = await openSound(await openContent(chat, file));

  if (!pieces && file.size > WHOLE_SOUND_BYTES) {
    throw new AppError('speech.noSound');
  }

  return pieces ?? whole;
};
