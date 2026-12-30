import { messageById } from '../../../core/chat/messageById.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { HELPER_FILES } from '../../../core/speech/config.ts';
import { modelFor } from '../../../core/speech/modelFor.ts';
import { speechModels } from '../../../core/speech/speechModels.ts';
import { SpeechState } from '../../../core/speech/SpeechState.ts';
import { downloadAsked, speechFailed, workMoved } from '../../speech/speechSlice.ts';
import { type NoteRef, SpeechStep } from '../../speech/types.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from '../app/errorMessage.ts';
import { downloadFiles } from './downloadFiles.ts';
import { hasEngine } from './hasEngine.ts';
import { keepSpeech } from './keepSpeech.ts';
import { noteKey } from './noteKey.ts';
import { readModels } from './readModels.ts';
import { spokenHere } from './spokenHere.ts';
import { watchSpeech } from './watchSpeech.ts';
import { writeNote } from './writeNote.ts';
import { writeOut } from './writeOut.ts';

type Options = {
  // Chosen by the user; else it is heard.
  language?: string;
  // What is missing may be downloaded: the user agreed.
  download?: boolean;
};

// Writes out one message now, as the user asked, before all that goes on by itself. What it needs is downloaded only
// once they agreed: the first time they are asked in a window (see SpeechState.asked), later the message itself says
// which language is missing. The text it had stays until the new one is there.
export const showText = (note: NoteRef, { language, download = false }: Options = {}): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const key = noteKey(note);
    const file = messageById(chatOf(getState().chat, note.chat).messages, note.id);

    if (file?.kind !== MessageKind.File || key in getState().speech.work) {
      return;
    }

    const move = (step: SpeechStep, part = 0) => dispatch(workMoved({ key, work: { step, part } }));

    const fetchFiles = (names: string[]) => {
      move(SpeechStep.Downloading);

      return dispatch(downloadFiles(names));
    };

    const write = () => {
      let shown = -1;

      move(SpeechStep.Writing);

      return dispatch(writeNote(note, {
        file,
        urgent: true,
        language,
        onPart: (part) => {
          const percent = Math.floor(part * 100);

          if (percent !== shown) {
            shown = percent;
            move(SpeechStep.Writing, part);
          }
        },
      }));
    };

    // The file of a language that isn't here; undefined: none writes it out.
    const missingFile = async (code: string) => modelFor(
      code,
      (await speechModels.list()).models,
      new Set(),
      await dispatch(spokenHere(note.chat)),
    );

    try {
      dispatch(watchSpeech());

      if (!hasEngine(await dispatch(readModels()))) {
        if (!download) {
          dispatch(downloadAsked(note));

          return;
        }

        await fetchFiles(HELPER_FILES);
      }

      let written = await write();
      const missing = written?.state === SpeechState.Missing ? written.language : null;
      const model = download && missing !== null ? await missingFile(missing) : undefined;

      if (model) {
        await fetchFiles([model.name]);
        written = await write();
      }

      if (written?.state === SpeechState.Missing) {
        dispatch(speechFailed({ key, trouble: { missing: written.language } }));
      } else if (written) {
        await dispatch(keepSpeech(note, written));
        dispatch(workMoved({ key, work: null }));
      }
    } catch (err) {
      const stopped = err instanceof DOMException && err.name === 'AbortError';

      if (!stopped) {
        console.warn('A voice message could not be written out', err);
      }

      dispatch(stopped
        ? workMoved({ key, work: null })
        : speechFailed({ key, trouble: { error: errorMessage(err, 'speech.failed') } }));
    }

    void dispatch(writeOut());
  }
;
