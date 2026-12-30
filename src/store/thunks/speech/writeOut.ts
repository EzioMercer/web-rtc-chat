import { MissingFile } from '../../../core/failure/MissingFile.ts';
import { deviceFacts } from '../../../core/speech/deviceFacts.ts';
import { speechPool } from '../../../core/speech/speechPool.ts';
import { SpeechState } from '../../../core/speech/SpeechState.ts';
import { SpeechTurn } from '../../../core/speech/SpeechTurn.ts';
import { tuneWorkers } from '../../../core/speech/tuneWorkers.ts';
import { workerLimit } from '../../../core/speech/workerLimit.ts';
import type { AppThunk } from '../../store.ts';
import { keepSpeech } from './keepSpeech.ts';
import { languagesHere } from './languagesHere.ts';
import { mayWrite } from './mayWrite.ts';
import { type Unwritten, unwrittenNotes } from './unwrittenNotes.ts';
import { writeNote } from './writeNote.ts';
import { writer } from './writer.ts';

// Writes one out, and keeps what became of it. Resolves to whether it is done: else it gave way (see speechPool) and
// is to be done later.
const writeOne = ({ chat, id, file }: Unwritten): AppThunk<Promise<boolean>> => async (dispatch) => {
  try {
    const written = await dispatch(writeNote({ chat, id }, { file, turn: SpeechTurn.ByItself }));

    if (!written) {
      return false;
    }

    writer.tuner.wrote(written.seconds, performance.now());
    await dispatch(keepSpeech({ chat, id }, written));
  } catch (err) {
    // The engine itself isn't here: nothing can be written out now.
    if (err instanceof MissingFile) {
      throw err;
    }

    console.warn('A voice message could not be written out', err);
    await dispatch(keepSpeech({ chat, id }, { state: SpeechState.Failed }));
  }

  return true;
};

// Once through all that is left, as many at once as is fastest here.
const writeAll = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  const languages = dispatch(languagesHere());
  const limit = getState().settings.speech.saveBattery ? 1 : workerLimit(deviceFacts());

  if (limit !== writer.limit) {
    Object.assign(writer, { limit, tuner: tuneWorkers(limit) });
  }

  writer.tuner.began(performance.now());

  const lanes = new Set<Promise<void>>();
  let failed: unknown = null;
  let left: Unwritten[] = [];
  let next: number | null | undefined;

  const go = () => failed === null && dispatch(mayWrite()) && !speechPool.isAsked();

  while (go()) {
    if (!left.length && next !== null) {
      const page: Awaited<ReturnType<ReturnType<typeof unwrittenNotes>>> = await dispatch(
        unwrittenNotes(languages, next),
      );

      left = page.notes;
      next = page.next;

      continue;
    }

    const note = left.shift();

    if (note) {
      const lane = dispatch(writeOne(note)).then((done) => {
        if (!done) {
          left.unshift(note);
        }
      }, (err: unknown) => {
        failed = err;
      }).finally(() => lanes.delete(lane));

      lanes.add(lane);
    } else if (!lanes.size) {
      break;
    }

    if (!note || lanes.size >= writer.tuner.count()) {
      await Promise.race(lanes);
    }
  }

  await Promise.all(lanes);

  if (failed !== null) {
    throw failed;
  }
};

// Writes out by itself what is said in the voice messages that have no text yet, newest first, while it may (see
// mayWrite). Asked for whenever that, or what is left, could have changed; it goes on where it stopped, as each text is
// kept at once.
export const writeOut = (): AppThunk<Promise<void>> => async (dispatch) => {
  writer.again = true;

  if (!dispatch(mayWrite())) {
    speechPool.stopIdleWork();

    return;
  }

  if (writer.running) {
    return;
  }

  writer.running = true;

  try {
    while (writer.again && dispatch(mayWrite()) && !speechPool.isAsked()) {
      writer.again = false;
      await dispatch(writeAll());
    }
  } catch (err) {
    console.warn('Voice messages are not written out now', err);
  } finally {
    writer.running = false;
  }
};
