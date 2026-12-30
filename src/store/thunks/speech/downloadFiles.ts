import { AppError } from '../../../core/i18n/AppError.ts';
import { keepSpeechFiles } from '../../../core/worker/keepSpeechFiles.ts';
import { speechModels } from '../../../core/speech/speechModels.ts';
import { downloadMoved } from '../../speech/speechSlice.ts';
import type { AppThunk } from '../../store.ts';
import { type Download, downloads } from './downloads.ts';
import { readModels } from './readModels.ts';

const fetchFile = (name: string, signal: AbortSignal): AppThunk<Promise<void>> => async (dispatch) => {
  let shown = -1;

  // As often as the percent changes: a piece comes every few milliseconds.
  const onPart = (part: number) => {
    const percent = Math.floor(part * 100);

    if (percent !== shown) {
      shown = percent;
      dispatch(downloadMoved({ name, part }));
    }
  };

  const fileIn = async (anew: boolean) => {
    const { helpers, models } = await speechModels.list(anew);
    const file = [...helpers, ...models].find(one => one.name === name);

    if (!file) {
      throw new AppError('speech.down');
    }

    return file;
  };

  const file = await fileIn(false);

  try {
    await speechModels.download(file, onPart, signal);
  } catch (err) {
    // Replaced by a newer one since we heard of it: then the new list has another fingerprint.
    const newer = err instanceof AppError && err.text.key === 'speech.damaged' ? await fileIn(true) : file;

    if (newer.hash === file.hash) {
      throw err;
    }

    await speechModels.download(newer, onPart, signal);
  }
};

const download = (name: string): AppThunk<Download> => (dispatch) => {
  const known = downloads.get(name);

  if (known) {
    return known;
  }

  const control = new AbortController();

  const done = (async () => {
    dispatch(downloadMoved({ name, part: 0 }));

    try {
      await dispatch(fetchFile(name, control.signal));
    } finally {
      downloads.delete(name);
      await dispatch(readModels());
      dispatch(downloadMoved({ name, part: null }));
    }

    keepSpeechFiles(true);
  })();
  const entry = { done, stop: () => control.abort() };

  downloads.set(name, entry);

  return entry;
};

// Downloads these files of the speech engine that aren't here yet, one after another. One coming already isn't asked
// for twice. Rejects when one doesn't come, or is stopped (AbortError).
export const downloadFiles = (names: string[]): AppThunk<Promise<void>> => async (dispatch) => {
  for (const name of names) {
    if (!(name in await speechModels.here())) {
      await dispatch(download(name)).done;
    }
  }
};
