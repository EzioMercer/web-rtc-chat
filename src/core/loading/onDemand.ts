import { MissingFile } from '../failure/MissingFile.ts';
import { LOAD_RETRY_MS, LOAD_TRIES } from './config.ts';
import { loadMissingStyles } from './loadMissingStyles.ts';

// A file of the app that isn't part of its first download.
export type OnDemand<T> = {
  // Its contents, loaded once; a failure (MissingFile) is tried again the next time it is asked for.
  load: () => Promise<T>;
  // Its contents if they are here already.
  loaded: () => T | null;
};

const pause = () => new Promise((resolve) => {
  setTimeout(resolve, LOAD_RETRY_MS);
});

// `download` is an import() of the file, in a function of its own: React Compiler can't read one inside a component.
// A moment without network is waited out; offline there is no point (the worker answers for the files it keeps).
export const onDemand = <T>(download: () => Promise<T>): OnDemand<T> => {
  let loading: Promise<T> | null = null;
  let contents: T | null = null;
  // Whether a try has failed: only then can its stylesheet be missing.
  let failed = false;

  const attempt = async (tries: number): Promise<T> => {
    try {
      if (failed) {
        await loadMissingStyles();
      }

      contents = await download();

      return contents;
    } catch (err) {
      failed = true;

      if (tries <= 1 || !navigator.onLine) {
        loading = null;
        throw new MissingFile(err);
      }

      await pause();

      return attempt(tries - 1);
    }
  };

  return {
    load: () => {
      loading ??= attempt(LOAD_TRIES);

      return loading;
    },
    loaded: () => contents,
  };
};
