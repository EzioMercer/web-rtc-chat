import { silenceOthers } from './silenceOthers.ts';

// Plays it alone: what was heard before pauses.
export const playOne = (media: HTMLMediaElement) => {
  silenceOthers(media);

  return media.play();
};
