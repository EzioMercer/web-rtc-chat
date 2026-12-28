import { openVideo } from './openVideo.ts';
import { Outlook } from './Outlook.ts';
import { planVideo } from './planVideo.ts';
import type { Preview } from './types.ts';

// What will become of a video sent smaller (see Outlook), without making anything yet: only its start and its lists are
// read.
export const lookAtVideo = async (file: Blob): Promise<Preview> => {
  const video = await openVideo(file).catch(() => null);
  const plan = video && planVideo(video.facts, file.size);

  if (!plan) {
    return { outlook: Outlook.AsItIs, bytes: file.size };
  }

  return await video.prepare(plan, async () => undefined).catch(() => null)
    ? { outlook: Outlook.Later, bytes: plan.bytes }
    : { outlook: Outlook.NotHere, bytes: file.size };
};
