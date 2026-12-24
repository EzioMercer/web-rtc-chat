import { useEffect, useState } from 'react';
import { AWAY_MS } from '../../core/webrtc/config.ts';

// Somebody may be looking: the app is on screen, or one of its videos is, in the browser's floating window. (Browsers
// that don't tell about that window: see PauseVideoSection.)
const inSight = () => document.visibilityState === 'visible' || Boolean(document.pictureInPictureElement);

// Nobody has looked at the app for a while: another tab or app is in front of it, or the screen is off. Back in sight,
// that is over at once.
export const useAway = (): boolean => {
  const [away, setAway] = useState(false);

  useEffect(() => {
    let timer = 0;

    const look = () => {
      window.clearTimeout(timer);

      if (inSight()) {
        setAway(false);
      } else {
        timer = window.setTimeout(() => setAway(!inSight()), AWAY_MS);
      }
    };

    look();
    // The floating window's events come up from the video.
    document.addEventListener('visibilitychange', look);
    document.addEventListener('enterpictureinpicture', look);
    document.addEventListener('leavepictureinpicture', look);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', look);
      document.removeEventListener('enterpictureinpicture', look);
      document.removeEventListener('leavepictureinpicture', look);
    };
  }, []);

  return away;
};
