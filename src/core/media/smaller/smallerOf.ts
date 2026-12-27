import { askWorker } from '../../worker/askWorker.ts';
import { makeSmallerPhoto } from './makeSmallerPhoto.ts';
import { makings } from './makings.ts';
import type { Making, Smaller, SmallerPhoto } from './types.ts';

const startWorker = () => new Worker(new URL('./photoWorker.ts', import.meta.url), { type: 'module' });

// They are made one at a time, in the order asked for: a photo needs far more memory while it is drawn than as a file.
let last: Promise<unknown> = Promise.resolve();

const nameOf = ({ name, type }: File) => (type === 'image/jpeg' ? name : `${name.replace(/\.[^.]*$/, '')}.jpg`);

const make = async (file: File): Promise<Smaller | null> => {
  const made = await askWorker<SmallerPhoto | null>(startWorker, file).catch((err: unknown) => {
    console.warn('The photo is made smaller on the page', err);

    return makeSmallerPhoto(file);
  });

  return made && {
    file: new File([made.blob], nameOf(file), { type: made.blob.type, lastModified: file.lastModified }),
    frame: made.frame,
  };
};

// The smaller copy of a chosen file (see canBeSmaller), made the first time it is asked for: the Send files window asks
// as it shows the file, and sending uses the same one. Null when the file is sent as it is (see makeSmallerPhoto).
export const smallerOf = (file: File): Making => {
  const known = makings.get(file);

  if (known) {
    return known;
  }

  let stopped = false;

  const done = last.then(() => (stopped ? null : make(file))).catch((err: unknown) => {
    console.warn('Sent as it is: it could not be made smaller', err);

    return null;
  });

  const making: Making = {
    done,
    stop: () => {
      stopped = true;
      makings.delete(file);
    },
  };

  last = done;
  makings.set(file, making);
  void done.then((result) => {
    making.result = stopped ? null : result;
  });

  return making;
};
