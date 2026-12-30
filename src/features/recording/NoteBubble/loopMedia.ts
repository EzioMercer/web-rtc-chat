// Plays it over and over without sound.
export const loopMedia = (media: HTMLMediaElement) => {
  media.muted = true;
  media.loop = true;
  void media.play().catch(() => undefined);
};
