import { speechModels } from '../../../core/speech/speechModels.ts';
import { speechPool } from '../../../core/speech/speechPool.ts';
import { SpeechTurn } from '../../../core/speech/SpeechTurn.ts';
import type { Begun, Speech, TimeRange } from '../../../core/speech/types.ts';
import { writeSound } from '../../../core/speech/writeSound.ts';
import { CallStatus } from '../../call/types.ts';
import type { NoteRef } from '../../speech/types.ts';
import type { AppThunk } from '../../store.ts';
import { piecesOf } from './piecesOf.ts';
import { spokenHere } from './spokenHere.ts';

type Options = {
  // The message's file.
  file: { id: string; size: number; mime: string };
  turn: SpeechTurn;
  // Chosen by the user.
  language?: string;
  onPart?: (part: number) => void;
  // It waits for a call to end, or goes on.
  onHeld?: (held: boolean) => void;
  // Of a film: the text as it grows, and which second of it is played now.
  onDraft?: (speech: Speech, written: TimeRange[]) => void;
  playedAt?: () => number;
  // What was written out of it before.
  begun?: Begun;
  // Stops it.
  signal?: AbortSignal;
};

// How often a film looks whether the call it waits for is over.
const CALL_LOOK_MS = 1_000;

// Writes out what is said in a message, by the languages on this device (see writeSound).
export const writeNote = (
  { chat }: NoteRef,
  { file, turn, language, onPart, onHeld, onDraft, playedAt, begun, signal }: Options,
): AppThunk<ReturnType<typeof writeSound>> => async (dispatch, getState) => {
  const usual = await dispatch(spokenHere(chat));
  const models = (await speechModels.known())?.models ?? [];
  const have = new Set(Object.keys(await speechModels.here()));
  const pieces = await piecesOf(chat, file, turn !== SpeechTurn.Long);

  return speechPool.use(turn, async (worker, isGivenUp) => {
    const isOver = () => isGivenUp() || signal?.aborted === true;

    const stop = () => void worker.stop().catch(() => undefined);

    // A call needs the processor: a film's next minute waits for its end.
    const isHeld = () => turn === SpeechTurn.Long && getState().call.status !== CallStatus.Idle && !isOver();

    const wait = async () => {
      if (!isHeld()) {
        return;
      }

      onHeld?.(true);

      while (isHeld()) {
        await new Promise((resolve) => {
          setTimeout(resolve, CALL_LOOK_MS);
        });
      }

      onHeld?.(false);
    };

    // The last piece begun by then.
    const wanted = () => Math.max(0, pieces.findLastIndex(({ from }) => from <= (playedAt?.() ?? 0)));

    signal?.addEventListener('abort', stop);

    try {
      return await writeSound(worker, pieces, {
        language,
        usual,
        models,
        have,
        begun,
        onPart,
        onDraft,
        wanted,
        wait,
        isOver,
      });
    } finally {
      signal?.removeEventListener('abort', stop);
    }
  });
};
