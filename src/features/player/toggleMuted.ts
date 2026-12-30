// Turns the sound off, or on as loud as it was.
export const toggleMuted = (media: HTMLMediaElement) => {
  media.muted = !media.muted;
};
