// How fast it plays (1: as it was made); voices keep their pitch.
export const setSpeed = (media: HTMLMediaElement, speed: number) => {
  media.playbackRate = speed;
};
