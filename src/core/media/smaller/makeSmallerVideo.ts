import type { Frame } from '../../chat/types.ts';
import type { TellPage } from '../../worker/types.ts';
import { cutPieces } from './cutPieces.ts';
import { openVideo } from './openVideo.ts';
import { planVideo } from './planVideo.ts';
import type { VideoTold } from './types.ts';

// Makes a video smaller (see planVideo), as an MP4, and tells how far it is and each piece of it as soon as it is
// whole: the next waits until that one is dealt with, so the memory never holds more than a few. Resolves with its size
// in pixels. Throws when it can't be made.
export const makeSmallerVideo = async (file: Blob, tell: TellPage<VideoTold>): Promise<Frame> => {
  const video = await openVideo(file);
  const plan = video && planVideo(video.facts, file.size);
  const pieces = cutPieces((n, piece, last) => tell({ n, piece, last }, [piece.buffer]));
  const make = plan && await video.prepare(plan, pieces.write);

  if (!make) {
    throw new Error('This video can\'t be made smaller here');
  }

  let percent = 0;

  await make((part) => {
    const now = Math.min(99, Math.floor(part * 100));

    if (now > percent) {
      percent = now;
      void tell({ percent });
    }
  });
  await pieces.end();

  return plan.frame;
};
