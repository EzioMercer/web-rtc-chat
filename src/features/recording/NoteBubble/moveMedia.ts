// Goes to a moment (seconds), playing or not.
export const moveMedia = (media: HTMLMediaElement, seconds: number) => {
  media.currentTime = seconds;
};
