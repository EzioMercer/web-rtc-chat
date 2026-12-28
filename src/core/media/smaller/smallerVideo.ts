import type { Frame } from '../../chat/types.ts';
import { ContentSink } from '../../history/ContentSink.ts';
import { createPieceWriter } from '../../history/createPieceWriter.ts';
import { askWorker } from '../../worker/askWorker.ts';
import { Outlook } from './Outlook.ts';
import { previewSmaller } from './previewSmaller.ts';
import { startVideoWorker } from './startVideoWorker.ts';
import type { Making, Smaller, VideoQuestion, VideoTold } from './types.ts';

type Options = {
  // Where the new file goes: saved as it is made, or kept in memory.
  sink: ContentSink;
  // How far it is.
  onPercent: (percent: number) => void;
};

const TYPE = 'video/mp4';

// They are made one at a time, in the order sent: each keeps the whole processor busy.
let last: Promise<unknown> = Promise.resolve();

const nameOf = ({ name, type }: File) => (type === TYPE ? name : `${name.replace(/\.[^.]*$/, '')}.mp4`);

const make = async (file: File, { sink, onPercent }: Options, signal: AbortSignal): Promise<Smaller> => {
  const writer = createPieceWriter(sink, TYPE);
  const question: VideoQuestion = { file, make: true };

  try {
    const frame = await askWorker<Frame, VideoTold>(startVideoWorker, question, {
      signal,
      hear: async (told) => {
        if ('percent' in told) {
          onPercent(told.percent);
        } else {
          writer.add(told.n, told.piece, told.last);
          await writer.written();
        }
      },
    });
    const { row, content } = await writer.finish();

    // Stopped at the last moment: what was saved goes, below.
    signal.throwIfAborted();

    return { name: nameOf(file), size: (row ?? content)?.size ?? 0, mime: TYPE, frame, row, content };
  } catch (err) {
    writer.cancel();

    throw err;
  }
};

// Makes the smaller copy of a video being sent (see makeSmallerVideo), piece by piece. `done` gives null when it goes
// as it is (see previewSmaller), and rejects when it was to be made smaller and couldn't be: going as it is after all,
// far bigger and with the place it was filmed at, isn't what the user chose. It is tried twice (a phone takes the
// encoder away from an app that isn't in front), the second time in memory: the device may have no room, or save
// nothing any more.
export const smallerVideo = (file: File, options: Options): Making => {
  const stopping = new AbortController();
  const { signal } = stopping;

  const work = async (): Promise<Smaller | null> => {
    const { outlook } = await previewSmaller(file);

    if (outlook !== Outlook.Later) {
      return null;
    }

    const made = last.then(() => {
      signal.throwIfAborted();

      return make(file, options, signal);
    }).catch((err: unknown) => {
      signal.throwIfAborted();
      console.warn('The video could not be made smaller: tried again', err);

      return make(file, { ...options, sink: ContentSink.Memory }, signal);
    });

    last = made.catch(() => undefined);

    return made;
  };

  return {
    done: work().catch((err: unknown) => {
      if (signal.aborted) {
        return null;
      }

      throw err;
    }),
    stop: () => stopping.abort(),
  };
};
