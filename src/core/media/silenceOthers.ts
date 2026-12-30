let playing: HTMLMediaElement | null = null;

// Only one voice message, video or sound is heard at a time: `media` has started, so the one before it pauses.
export const silenceOthers = (media: HTMLMediaElement) => {
  if (playing && playing !== media) {
    playing.pause();
  }

  playing = media;
};
