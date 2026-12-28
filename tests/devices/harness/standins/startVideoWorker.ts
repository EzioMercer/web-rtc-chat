import { FILE_CHUNK } from '../../../../src/core/history/config.ts';
import { Outlook } from '../../../../src/core/media/smaller/Outlook.ts';
import type { VideoQuestion, VideoTold } from '../../../../src/core/media/smaller/types.ts';
import { type Film, SMALL_VIDEO } from '../videos.ts';

declare const testFilm: Film;

const LOOK_MS = 50;
const STEPS = 4;

const pause = (ms: number) => new Promise<void>((resolve) => {
  setTimeout(resolve, ms);
});

const bytes = (length: number) => Uint8Array.from({ length }, (_, i) => (i * 13) ^ (i >> 9));

// In place of the video worker (there are no workers here, and no browser's encoder): tells and answers as it does, and
// takes as long as the device says. Every video becomes the same.
export const startVideoWorker = () => {
  let stopped = false;

  let heard: () => void = () => undefined;

  const say = (data: object) => {
    if (!stopped) {
      worker.onmessage?.({ data });
    }
  };

  const tell = (told: VideoTold) => new Promise<void>((resolve) => {
    heard = resolve;
    say({ told });
  });

  const make = async () => {
    for (let step = 1; step <= STEPS; step += 1) {
      await pause(testFilm.ms / STEPS);
      await tell({ percent: step * 100 / STEPS - 1 });

      if (step === STEPS / 2 && testFilm.breaks > 0) {
        testFilm.breaks -= 1;
        say({ error: 'The encoder is gone' });

        return;
      }
    }

    // The first one last, as the real one does (see cutPieces).
    await tell({ n: 1, piece: bytes(SMALL_VIDEO.size - FILE_CHUNK), last: true });
    await tell({ n: 0, piece: bytes(FILE_CHUNK), last: false });
    say({ answer: SMALL_VIDEO.frame });
  };

  const look = async (file: Blob) => {
    const { outlook } = testFilm;

    await pause(LOOK_MS);
    say({ answer: { outlook, bytes: outlook === Outlook.Later ? SMALL_VIDEO.size : file.size } });
  };

  const worker = {
    onmessage: null as ((event: { data: object }) => void) | null,
    onerror: null,
    postMessage: (question: VideoQuestion | null) => {
      if (question) {
        void (question.make ? make() : look(question.file));
      } else {
        heard();
      }
    },
    terminate: () => {
      stopped = true;
    },
  };

  return worker;
};
