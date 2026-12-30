import { SpeechOp } from './SpeechOp.ts';
import type { HeardWord } from './types.ts';
import type { Heard, SpeechAnswer, SpeechReply, SpeechRequest } from './workerTypes.ts';

type OnPart = (part: number, words: HeardWord[]) => void;

type Waiting = {
  resolve: (answer: SpeechAnswer) => void;
  reject: (err: unknown) => void;
  onPart?: OnPart;
};

export type SpeechWorker = ReturnType<typeof createSpeechWorker>;

// One speech engine (see speechWorker), for one sound at a time, whole or piece by piece: `hear` or `take` gives it a
// piece, `write` writes that out, once the language's model is loaded, and `finish` ends it.
export const createSpeechWorker = () => {
  const worker = new Worker(new URL('./speechWorker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, Waiting>();
  let next = 0;

  const end = (err: unknown = new Error('Speech: stopped')) => {
    worker.terminate();
    waiting.forEach(({ reject }) => reject(err));
    waiting.clear();
  };

  const ask = <T extends SpeechAnswer>(
    request: SpeechRequest,
    onPart?: OnPart,
    transfer: Transferable[] = [],
  ) => new Promise<T>((resolve, reject) => {
    next += 1;
    waiting.set(next, { resolve: resolve as (answer: SpeechAnswer) => void, reject, onPart });
    worker.postMessage({ id: next, request }, transfer);
  });

  worker.onmessage = ({ data }: MessageEvent<SpeechReply>) => {
    const entry = waiting.get(data.id);

    if ('part' in data) {
      entry?.onPart?.(data.part, data.words);

      return;
    }

    waiting.delete(data.id);

    if ('error' in data) {
      entry?.reject(new Error(data.error));
    } else {
      entry?.resolve(data.answer);
    }
  };
  worker.onerror = (event) => {
    event.preventDefault();
    end(new Error(`Speech: the worker could not run (${event.message || 'worker error'})`));
  };

  return {
    start: (voice: Blob, language: Blob) => ask<null>({ op: SpeechOp.Start, voice, language }),
    has: (name: string) => ask<boolean>({ op: SpeechOp.Has, name }),
    load: (name: string, model: Blob) => ask<null>({ op: SpeechOp.Load, name, model }),
    // The sound (its channels) goes to the worker: it isn't here any more.
    hear: (sound: Float32Array<ArrayBuffer>[]) => (
      ask<Heard>({ op: SpeechOp.Hear, sound }, undefined, sound.map(({ buffer }) => buffer))
    ),
    take: (sound: Float32Array<ArrayBuffer>[]) => (
      ask<null>({ op: SpeechOp.Take, sound }, undefined, sound.map(({ buffer }) => buffer))
    ),
    // `first`: a new text begins with it. `onPart`: how much of it is done (0 to 1), and the words that came since, by
    // the time from the first one's beginning. False: stopped before its end.
    write: (name: string, language: string, first: boolean, onPart: OnPart) => (
      ask<boolean>({ op: SpeechOp.Write, name, language, first }, onPart)
    ),
    finish: () => ask<HeardWord[]>({ op: SpeechOp.Finish }),
    stop: () => ask<null>({ op: SpeechOp.Stop }),
    end,
  };
};
