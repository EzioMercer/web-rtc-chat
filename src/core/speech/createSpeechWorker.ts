import { SpeechOp } from './SpeechOp.ts';
import type { HeardWord } from './types.ts';
import type { Heard, SpeechAnswer, SpeechReply, SpeechRequest } from './workerTypes.ts';

type Waiting = {
  resolve: (answer: SpeechAnswer) => void;
  reject: (err: unknown) => void;
  onPart?: (part: number) => void;
};

export type SpeechWorker = ReturnType<typeof createSpeechWorker>;

// One speech engine (see speechWorker), for one sound at a time: first `hear`, which takes the sound, then `write`,
// once the language's model is loaded.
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
    onPart?: (part: number) => void,
    transfer: Transferable[] = [],
  ) => new Promise<T>((resolve, reject) => {
    next += 1;
    waiting.set(next, { resolve: resolve as (answer: SpeechAnswer) => void, reject, onPart });
    worker.postMessage({ id: next, request }, transfer);
  });

  worker.onmessage = ({ data }: MessageEvent<SpeechReply>) => {
    const entry = waiting.get(data.id);

    if ('part' in data) {
      entry?.onPart?.(data.part);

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
    // Null: stopped before its end. `onPart`: how much is done (0 to 1).
    write: (name: string, language: string, onPart?: (part: number) => void) => (
      ask<HeardWord[] | null>({ op: SpeechOp.Write, name, language }, onPart)
    ),
    stop: () => ask<null>({ op: SpeechOp.Stop }),
    end,
  };
};
