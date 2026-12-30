import { baseLanguage } from './baseLanguage.ts';
import { ENOUGH_SPEECH, LEAST_SPEECH, SPEECH_RATE } from './config.ts';
import type { SpeechWorker } from './createSpeechWorker.ts';
import { guessLanguage } from './guessLanguage.ts';
import { modelFor } from './modelFor.ts';
import { nextPiece } from './nextPiece.ts';
import { speechModels } from './speechModels.ts';
import { SpeechState } from './SpeechState.ts';
import { toSpeech } from './toSpeech.ts';
import type { Begun, HeardWord, Run, SoundPiece, Speech, SpeechModel, TimeRange } from './types.ts';
import type { Heard } from './workerTypes.ts';

type Options = {
  // The language, when the user chose it; else it is heard, among those `usual` in this chat first.
  language?: string;
  usual: string[];
  models: SpeechModel[];
  // The names of those on this device.
  have: ReadonlySet<string>;
  // What was written out of it before, to go on with; kept as it grows. Once it is over it is left alone: another may
  // be going on with it already.
  begun?: Begun;
  onPart?: (part: number) => void;
  // What there is of the text already, and the stretches of the sound it is of (ms).
  onDraft?: (speech: Speech, written: TimeRange[]) => void;
  // Which piece is wanted most now: the one being played.
  wanted?: () => number;
  // Before each piece: waits while nothing may be written out.
  wait?: () => Promise<void>;
  isOver: () => boolean;
};

// `seconds`: how much of the sound was listened to for its language: all of one that is a single piece.
type Written = { state: SpeechState.Written; speech: Speech; seconds: number }
  | { state: SpeechState.Missing; language: string; seconds: number };

// The engine holds the last words back, and they went with it when it was stopped: the last piece is written again,
// unless words after it have come.
const reopen = ({ runs, done }: Begun, pieces: SoundPiece[]) => {
  const run = runs.at(-1);

  if (!run || run.closed) {
    return;
  }

  const end = pieces[run.last + 1]?.from ?? Infinity;

  if (!run.words.some(({ start }) => start >= end)) {
    done.delete(run.last);
    run.last -= 1;
  }

  if (run.last < run.from) {
    runs.pop();

    return;
  }

  run.words = run.words.filter(({ start }) => start < pieces[run.last + 1].from);
  run.closed = true;
};

// Writes out what is said in a sound, with a worker of its own. In a language that isn't on this device it only says
// which it is. Null: stopped before its end.
export const writeSound = async (
  worker: SpeechWorker,
  pieces: SoundPiece[],
  {
    language: chosen,
    usual,
    models,
    have,
    begun = { language: null, runs: [], done: new Set(), silent: [] },
    onPart,
    onDraft,
    wanted = () => 0,
    wait,
    isOver,
  }: Options,
): Promise<Written | null> => {
  const { runs, done, silent } = begun;
  let seconds = 0;
  // The piece the worker has.
  let held: number | null = null;

  const read = async (n: number) => {
    const channels = await pieces[n].read();

    held = n;

    return channels;
  };

  // Until enough speech is heard to be sure of its language (a film may begin with music): that of the piece with the
  // most of it.
  const hear = async (): Promise<Heard | null> => {
    const heard = new Set<number>();
    let best: Heard = { seconds: 0, chances: {} };
    let spoken = 0;

    for (
      let n = nextPiece(pieces.length, heard, null, wanted());
      n !== null && spoken < ENOUGH_SPEECH;
      n = nextPiece(pieces.length, heard, n, n)
    ) {
      await wait?.();

      if (isOver()) {
        return null;
      }

      const channels = await read(n);

      seconds += (channels[0]?.length ?? 0) / SPEECH_RATE;

      const one = await worker.hear(channels);

      if (isOver()) {
        return null;
      }

      heard.add(n);
      spoken += one.seconds;

      if (one.seconds < LEAST_SPEECH) {
        done.add(n);
        silent.push(n);
      } else if (one.seconds > best.seconds) {
        best = one;
      }
    }

    return best;
  };

  if (begun.language === null) {
    done.clear();
    silent.length = 0;

    const heard = await hear();

    if (!heard) {
      return null;
    }

    if (!heard.seconds) {
      return { state: SpeechState.Written, speech: toSpeech(chosen ?? '', []), seconds };
    }

    const language = baseLanguage(chosen ?? guessLanguage(heard.chances, usual) ?? usual[0]);
    const model = modelFor(language, models, have, usual);

    if (!model || !have.has(model.name)) {
      return { state: SpeechState.Missing, language, seconds };
    }

    begun.language = language;
  }

  const { language } = begun;
  const model = modelFor(language, models, have, usual);

  if (!model || !have.has(model.name)) {
    return { state: SpeechState.Missing, language, seconds };
  }

  const draft = () => {
    const inOrder = runs.toSorted((a, b) => a.from - b.from);

    return toSpeech(language, inOrder.flatMap(({ words }) => words));
  };

  // From the beginning of a piece to the end of one, in ms.
  const stretch = (from: number, last: number): TimeRange => ({
    from: pieces[from].from * 1000,
    to: last + 1 < pieces.length ? pieces[last + 1].from * 1000 : Number.MAX_SAFE_INTEGER,
  });

  // What is written out by now: of the run going on, as far as its last word.
  const written = (): TimeRange[] => [
    ...silent.map(n => stretch(n, n)),
    ...runs.map(({ from, last, words, closed }) => (closed
      ? stretch(from, last)
      : { ...stretch(from, last), to: (words.at(-1)?.end ?? pieces[from].from) * 1000 })),
  ];

  const add = (run: Run, words: HeardWord[]) => {
    const from = pieces[run.from].from;

    run.words.push(...words.map(word => ({ ...word, start: from + word.start, end: from + word.end })));
  };

  const finish = async () => {
    const run = runs.at(-1);

    if (run && !run.closed) {
      const words = await worker.finish();

      if (!isOver()) {
        add(run, words);
        run.closed = true;
      }
    }
  };

  reopen(begun, pieces);

  if (runs.length) {
    onDraft?.(draft(), written());
  }

  if (!await worker.has(model.name)) {
    await worker.load(model.name, await speechModels.read(model.name));
  }

  for (let n = nextPiece(pieces.length, done, null, wanted()); n !== null;) {
    const open = runs.at(-1);
    const goesOn = open?.closed === false && open.last === n - 1;

    if (!goesOn) {
      await finish();
    }

    await wait?.();

    if (isOver()) {
      return null;
    }

    if (!goesOn) {
      runs.push({ from: n, last: n, words: [], closed: false });
    }

    const run = runs[runs.length - 1];

    if (held !== n) {
      await worker.take(await read(n));
    }

    const isWhole = !isOver() && await worker.write(model.name, language, !goesOn, (part, words) => {
      if (isOver()) {
        return;
      }

      add(run, words);
      onPart?.((done.size + part) / pieces.length);

      if (words.length) {
        onDraft?.(draft(), written());
      }
    });

    if (!isWhole || isOver()) {
      return null;
    }

    run.last = n;
    done.add(n);
    n = nextPiece(pieces.length, done, n, wanted());
  }

  await finish();

  return isOver() ? null : { state: SpeechState.Written, speech: draft(), seconds };
};
