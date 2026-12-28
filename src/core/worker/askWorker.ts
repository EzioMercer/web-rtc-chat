import type { WorkerAnswer } from './types.ts';

type Options<Told> = {
  // What the worker tells on its way to the answer (see TellPage), one after another. If it throws, the worker stops,
  // and that is the reason.
  hear?: (told: Told) => Promise<void> | void;
  // The answer isn't wanted any more: the worker stops at once.
  signal?: AbortSignal;
};

// Has a worker started for this one question answer it (see answerPage), and stops it after: heavy work that would
// freeze the page. Rejects when the worker can't run (no workers here, its file not downloaded, no memory): the caller
// then does the work on the page.
export const askWorker = <Answer, Told = never>(
  start: () => Worker,
  question: unknown,
  { hear, signal }: Options<Told> = {},
): Promise<Answer> => new Promise((resolve, reject) => {
  signal?.throwIfAborted();

  const worker = start();
  let hearing: Promise<void> = Promise.resolve();

  const fail = (err: unknown) => {
    worker.terminate();
    reject(err);
  };

  worker.onmessage = ({ data }: MessageEvent<WorkerAnswer<Answer, Told>>) => {
    if ('told' in data) {
      hearing = hearing.then(() => hear?.(data.told)).then(() => worker.postMessage(null));
      hearing.catch(fail);
    } else if ('error' in data) {
      fail(new Error(data.error));
    } else {
      worker.terminate();
      resolve(data.answer);
    }
  };
  worker.onerror = (event) => {
    event.preventDefault();
    fail(new Error(`The worker could not run (${event.message || 'worker error'})`));
  };
  signal?.addEventListener('abort', () => fail(signal.reason), { once: true });
  worker.postMessage(question);
});
