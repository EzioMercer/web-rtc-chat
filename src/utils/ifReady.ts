// What a promise gives if it is there already, without waiting for it; undefined otherwise.
export const ifReady = <T>(promise: Promise<T>): Promise<T | undefined> => (
  Promise.race([promise, Promise.resolve(undefined)])
);
