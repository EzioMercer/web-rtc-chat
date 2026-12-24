import type { WorkerAnswer } from './types.ts';

// Has a worker started for this one question answer it (see answerPage), and stops it after: heavy work that would
// freeze the page. Rejects when the worker can't run (no workers here, its file not downloaded, no memory): the caller
// then does the work on the page.
export const askWorker = <Answer>(start: () => Worker, question: unknown): Promise<Answer> => new Promise(
  (resolve, reject) => {
    const worker = start();

    worker.onmessage = ({ data }: MessageEvent<WorkerAnswer<Answer>>) => {
      worker.terminate();

      if ('error' in data) {
        reject(new Error(data.error));
      } else {
        resolve(data.answer);
      }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      worker.terminate();
      reject(new Error(`The worker could not run (${event.message || 'worker error'})`));
    };
    worker.postMessage(question);
  },
);
