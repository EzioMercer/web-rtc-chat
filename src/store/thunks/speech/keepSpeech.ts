import { fileIndex } from '../../../core/history/fileIndex.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { memorySpeech } from '../../../core/speech/memorySpeech.ts';
import { packSpeech } from '../../../core/speech/packSpeech.ts';
import { SpeechState } from '../../../core/speech/SpeechState.ts';
import type { Speech } from '../../../core/speech/types.ts';
import { data } from '../../../core/storage/data.ts';
import { ChangeType } from '../../../core/storage/engineTypes.ts';
import { speechWritten } from '../../chat/chatSlice.ts';
import { textsChanged } from '../../speech/speechSlice.ts';
import type { NoteRef } from '../../speech/types.ts';
import type { AppThunk } from '../../store.ts';
import { noteKey } from './noteKey.ts';

type What = { state: SpeechState.Written; speech: Speech }
  | { state: SpeechState.Removed | SpeechState.Failed }
  | { state: SpeechState.Missing; language: string };

// Keeps what became of a message's words, and shows it: saved with its content, so every message with the same one has
// it, or only in this tab when the message isn't saved.
export const keepSpeech = (note: NoteRef, what: What): AppThunk<Promise<void>> => async (dispatch) => {
  const speech = what.state === SpeechState.Written ? what.speech : null;
  const language = speech?.language ?? (what.state === SpeechState.Missing ? what.language : '');
  const row = { state: what.state, language, data: speech ? packSpeech(speech) : '' };
  const content = isSaving() ? fileIndex.of(note.chat, note.id) : undefined;

  if (content) {
    await data.write([{ type: ChangeType.PutSpeech, blob: content.id, speech: row }]);
  } else {
    memorySpeech.set(noteKey(note), { ...row, data: '' });
  }

  dispatch(speechWritten({ files: content ? fileIndex.usersOf(content.id) : [note], speech }));
  dispatch(textsChanged());
};
