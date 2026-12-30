import { loadFileBlob } from '../../../core/history/loadFileBlob.ts';
import { speechModels } from '../../../core/speech/speechModels.ts';
import { speechPool } from '../../../core/speech/speechPool.ts';
import { writeSound } from '../../../core/speech/writeSound.ts';
import type { NoteRef } from '../../speech/types.ts';
import type { AppThunk } from '../../store.ts';
import { spokenHere } from './spokenHere.ts';

type Options = {
  // The message's file.
  file: { id: string; size: number; mime: string };
  // The user asked for it.
  urgent: boolean;
  // Chosen by the user.
  language?: string;
  onPart?: (part: number) => void;
};

// Writes out what is said in a message, by the languages on this device (see writeSound).
export const writeNote = (
  { chat }: NoteRef,
  { file, urgent, language, onPart }: Options,
): AppThunk<ReturnType<typeof writeSound>> => async (dispatch) => {
  const usual = await dispatch(spokenHere(chat));
  const models = (await speechModels.known())?.models ?? [];
  const have = new Set(Object.keys(await speechModels.here()));
  const sound = await loadFileBlob(chat, file);

  return speechPool.use(urgent, (worker, isOver) => (
    writeSound(worker, sound, { language, usual, models, have, onPart, isOver })
  ));
};
