// Stops it at a moment (seconds), with its sound on: it plays from there next.
export const cueMedia = (media: HTMLMediaElement, seconds: number) => {
  media.pause();
  media.muted = false;
  media.loop = false;
  media.currentTime = seconds;
};
