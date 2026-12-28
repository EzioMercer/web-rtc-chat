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
    name: nameOf(file),
    size: made.blob.size,
    mime: made.blob.type,
    frame: made.frame,
    content: made.blob,
  };
};

// The smaller copy of a chosen photo (see canBeSmaller), made the first time it is asked for: the Send files window
// asks as it shows the file, and sending uses the same one. Null when it is sent as it is (see makeSmallerPhoto).
export const smallerPhoto = (file: File): Making => {
  const known = makings.get(file);

  if (known) {
    return known;
  }

  let stopped = false;

  const made = last.then(() => (stopped ? null : make(file))).catch((err: unknown) => {
    console.warn('Sent as it is: it could not be made smaller', err);

    return null;
  });

  const making: Making = {
    done: made.then(copy => (stopped ? null : copy)),
    stop: () => {
      stopped = true;
      makings.delete(file);
    },
  };

  last = made;
  makings.set(file, making);

  return making;
};
