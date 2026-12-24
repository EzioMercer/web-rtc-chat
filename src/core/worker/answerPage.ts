import type { WorkerAnswer } from './types.ts';

// In a worker made for one question (see askWorker): answers it with `job`, or with why it couldn't.
export const answerPage = <Question, Answer>(job: (question: Question) => Promise<Answer>) => {
  const scope = self as unknown as {
    postMessage: (answer: WorkerAnswer<Answer>) => void;
    onmessage: ((event: MessageEvent<Question>) => void) | null;
  };

  scope.onmessage = ({ data }) => {
    job(data).then(
      answer => scope.postMessage({ answer }),
      (err: unknown) => scope.postMessage({ error: String((err as Error | null)?.message ?? err) }),
    );
  };
};
