import { useEffect, useState } from 'react';
import { AWAY_MS } from '../../core/webrtc/config.ts';

// Nobody has looked at their video for a while: another tab or app is in front of this one, the screen is off, or it
// isn't `shown` anywhere in the app (another chat is open, and the small video closed). Back in sight, that is over at
// once. In the browser's floating window it is always in sight. (Browsers that don't tell about that window: see
// PauseVideoSection.)
export const useAway = (shown: boolean): boolean => {
  const [away, setAway] = useState(false);

  useEffect(() => {
    let timer = 0;

    const inSight = () => (
      (shown && document.visibilityState === 'visible') || Boolean(document.pictureInPictureElement)
    );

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
  }, [shown]);

  return away;
};
