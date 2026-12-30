import { HELPER_FILES } from '../../../core/speech/config.ts';
import { baseLanguage } from '../../../core/speech/baseLanguage.ts';
import { modelFor } from '../../../core/speech/modelFor.ts';
import { speechModels } from '../../../core/speech/speechModels.ts';
import { SpeechState } from '../../../core/speech/SpeechState.ts';
import { SpeechTurn } from '../../../core/speech/SpeechTurn.ts';
import { downloadAsked, speechFailed, workMoved } from '../../speech/speechSlice.ts';
import { type NoteRef, SpeechStep } from '../../speech/types.ts';
import type { Begun } from '../../../core/speech/types.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from '../app/errorMessage.ts';
import { downloadFiles } from './downloadFiles.ts';
import { filmWritings } from './filmWritings.ts';
import { hasEngine } from './hasEngine.ts';
import { keepSpeech } from './keepSpeech.ts';
import { noteKey } from './noteKey.ts';
import { playing } from './playing.ts';
import { readModels } from './readModels.ts';
import { showDraft } from './showDraft.ts';
import { soundFile } from './soundFile.ts';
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

// How far a film's text is, to go on with; another language begins anew.
const begunOf = (key: string, language?: string): Begun => {
  const before = filmWritings.begun.get(key);
  const begun = before && (language === undefined || before.language === baseLanguage(language))
    ? before
    : { language: null, runs: [], done: new Set<number>(), silent: [] };

  filmWritings.begun.set(key, begun);

  return begun;
};

// Writes out one message now, as the user asked, before all that goes on by itself. What it needs is downloaded only
// once they agreed: the first time they are asked in a window (see SpeechState.asked), later the message itself says
// which language is missing. The text it had stays until the new one is there. A film's captions (see showCaptions) may
// take minutes: they grow meanwhile, and turning them off stops it.
export const showText = (note: NoteRef, { language, download = false }: Options = {}): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const key = noteKey(note);
    const file = dispatch(soundFile(note));

    // A film's may be begun again, in another language.
    if (!file || (key in getState().speech.work && (file.recording || language === undefined))) {
      return;
    }

    const turn = file.recording ? SpeechTurn.Asked : SpeechTurn.Long;
    const control = new AbortController();

    const { signal } = control;

    // Stopped, it says nothing any more: it may have been begun again.
    const move = (step: SpeechStep, part = 0) => {
      if (!signal.aborted) {
        dispatch(workMoved({ key, work: { step, part } }));
      }
    };

    const fetchFiles = (names: string[]) => {
      move(SpeechStep.Downloading);

      return dispatch(downloadFiles(names));
    };

    const writeOnce = () => {
      let shown = 0;

      move(SpeechStep.Writing);

      return dispatch(writeNote(note, {
        file,
        turn,
        signal,
        begun: file.recording ? undefined : begunOf(key, language),
        playedAt: () => playing.get(key)?.() ?? 0,
        onDraft: dispatch(showDraft(key)),
        language,
        onHeld: held => move(held ? SpeechStep.AfterCall : SpeechStep.Writing, shown / 100),
        onPart: (part) => {
          const percent = Math.floor(part * 100);

          if (percent !== shown) {
            shown = percent;
            move(SpeechStep.Writing, percent / 100);
          }
        },
      }));
    };

    // A film gives its worker to a message asked for meanwhile, then goes on.
    const write = async () => {
      let written = await writeOnce();

      while (!written && !file.recording && !signal.aborted) {
        written = await writeOnce();
      }

      return written;
    };

    // The file of a language that isn't here; undefined: none writes it out.
    const missingFile = async (code: string) => modelFor(
      code,
      (await speechModels.list()).models,
      new Set(),
      await dispatch(spokenHere(note.chat)),
    );

    if (!file.recording) {
      filmWritings.controls.get(key)?.abort();
      filmWritings.controls.set(key, control);
    }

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

      // Stopped meanwhile, nothing of it is kept.
      if (written?.state === SpeechState.Missing && !signal.aborted) {
        dispatch(speechFailed({ key, trouble: { missing: written.language } }));
      } else if (written?.state === SpeechState.Written && !signal.aborted) {
        filmWritings.begun.delete(key);
        await dispatch(keepSpeech(note, written));
        dispatch(workMoved({ key, work: null }));
      }
    } catch (err) {
      const stopped = err instanceof DOMException && err.name === 'AbortError';

      if (!stopped) {
        console.warn('A voice message could not be written out', err);
      }

      if (!signal.aborted) {
        dispatch(stopped
          ? workMoved({ key, work: null })
          : speechFailed({ key, trouble: { error: errorMessage(err, 'speech.failed') } }));
      }
    } finally {
      if (filmWritings.controls.get(key) === control) {
        filmWritings.controls.delete(key);
      }
    }

    void dispatch(writeOut());
  };
