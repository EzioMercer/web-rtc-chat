import { silenceOthers } from '../../core/media/silenceOthers.ts';
import { soundLevel } from './soundLevel.ts';

// Looks far past any end.
const FAR = 1e9;

// What every player does by itself: starts as loud as the last one was set, is heard alone however it was started (by
// its tab, a headset's button or the browser's small window), and finds out how long a recording is that doesn't say:
// the browser knows once it has been at its end. Only one read from memory: another would be read whole for it. Returns
// what ends it.
export const startPlayer = (media: HTMLMediaElement) => {
  let looking = false;

  const onPlay = () => silenceOthers(media);

  const onLength = () => {
    if (media.duration === Infinity && !looking && media.currentSrc.startsWith('blob:')) {
      looking = true;
      media.currentTime = FAR;
    } else if (looking && Number.isFinite(media.duration)) {
      looking = false;
      media.currentTime = 0;
    }
  };

  media.volume = soundLevel.chosen;
  media.addEventListener('play', onPlay);
  media.addEventListener('durationchange', onLength);
  onLength();

  return () => {
    media.removeEventListener('play', onPlay);
    media.removeEventListener('durationchange', onLength);
  };
};
