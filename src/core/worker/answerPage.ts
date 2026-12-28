import type { TellPage, WorkerAnswer } from './types.ts';

// In a worker made for one question (see askWorker): answers it with `job`, or with why it couldn't. What `job` tells
// the page on the way is dealt with there one after another, and each is answered in that order.
export const answerPage = <Question, Answer, Told = never>(
  job: (question: Question, tell: TellPage<Told>) => Promise<Answer>,
) => {
  const scope = self as unknown as {
    postMessage: (answer: WorkerAnswer<Answer, Told>, transfer?: Transferable[]) => void;
    onmessage: ((event: MessageEvent) => void) | null;
  };
  const waiting: (() => void)[] = [];

  const tell: TellPage<Told> = (told, transfer = []) => new Promise((resolve) => {
    waiting.push(resolve);
    scope.postMessage({ told }, transfer);
  });

  scope.onmessage = ({ data }: MessageEvent<Question>) => {
    scope.onmessage = () => waiting.shift()?.();
    job(data, tell).then(
      answer => scope.postMessage({ answer }),
      (err: unknown) => scope.postMessage({ error: String((err as Error | null)?.message ?? err) }),
    );
  };
};
