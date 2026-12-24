import { callVideo } from './callVideo.mjs';

// Whether the other side's video (with `ours`, ours) is seen in the call and its picture moves on.
export const videoPlays = async (page, which) => page.evaluate(async (video) => {
  const before = video?.currentTime ?? 0;

  await new Promise(resolve => setTimeout(resolve, 600));

  return Boolean(video && video.videoWidth > 0 && video.currentTime > before);
}, await callVideo(page, which));
