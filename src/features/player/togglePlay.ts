import { playOne } from '../../core/media/playOne.ts';

// Plays it, or pauses it. One that couldn't be read is tried once more.
export const togglePlay = (media: HTMLMediaElement) => {
  if (!media.paused && !media.ended) {
    media.pause();

    return;
  }

  if (media.error) {
    media.load();
  }

  // Refused or broken: the player shows it (see useMediaValue).
  playOne(media).catch(() => undefined);
};
