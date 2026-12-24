let controller: AbortController | null = null;

let ended: () => void = () => undefined;

let whole: Promise<void> = Promise.resolve();

// The backup being made or restored now (or the saved data moving), one at a time.
export const backupRun = {
  // Begins one; the signal says when it was stopped.
  begin: (): AbortSignal => {
    controller = new AbortController();
    whole = new Promise((resolve) => {
      ended = resolve;
    });

    return controller.signal;
  },
  end: () => {
    controller = null;
    ended();
  },
  // Stops it (Cancel on its screen or bar).
  cancel: () => controller?.abort(),
  // Resolves once nothing of it runs any more.
  over: (): Promise<void> => whole,
  // Stops it and resolves once nothing of it runs any more.
  stop: (): Promise<void> => {
    controller?.abort();

    return whole;
  },
};
