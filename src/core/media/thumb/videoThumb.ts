import { THUMB_VIDEO_AT, THUMB_VIDEO_WAIT_MS } from '../config.ts';
import { hiddenVideo } from '../hiddenVideo.ts';
import { drawThumb } from './drawThumb.ts';

const heard = (video: HTMLVideoElement, event: string) => new Promise<void>((resolve) => {
  video.addEventListener(event, () => resolve(), { once: true });
});

// A video's small picture: how it looks a moment after its start (the very first picture is often black). The browser
// reads it away from the page by itself. Rejects when it can't show it, or takes too long.
export const videoThumb = async (file: Blob): Promise<Blob> => {
  const url = URL.createObjectURL(file);
  const video = hiddenVideo();
  let timer = 0;

  const failed = new Promise<never>((_, reject) => {
    video.onerror = () => reject(new Error('This browser can\'t show the video'));
    timer = window.setTimeout(() => reject(new Error('The video took too long')), THUMB_VIDEO_WAIT_MS);
  });

  const draw = async () => {
    const known = heard(video, 'loadedmetadata');

    video.src = url;
    await known;

    const read = heard(video, 'loadeddata');
    const there = heard(video, 'seeked');

    // One just recorded may not know how long it is.
    video.currentTime = Number.isFinite(video.duration) ? Math.min(THUMB_VIDEO_AT, video.duration / 2) : 0;
    await there;

    // Gone there at once, with nothing read yet.
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      await read;
    }

    if (!video.videoWidth || !video.videoHeight) {
      throw new Error('Only sound');
    }

    return drawThumb(video, { width: video.videoWidth, height: video.videoHeight });
  };

  video.preload = 'auto';

  try {
    return await Promise.race([draw(), failed]);
  } finally {
    window.clearTimeout(timer);
    video.onerror = null;
    video.removeAttribute('src');
    video.load();
    video.remove();
    URL.revokeObjectURL(url);
  }
};
