import { useSyncExternalStore } from 'react';

const JUMPS = ['play', 'pause', 'seeking', 'timeupdate', 'emptied'];

// Where it is (seconds), as often as the screen is drawn while it plays: the browser's own event for it comes only a
// few times a second, and a line would move in steps. `read`: only what comes of it, drawn anew when that is another.
export const usePosition = <T extends number | null>(
  media: HTMLMediaElement | null,
  read: (seconds: number) => T,
) => useSyncExternalStore(
  (changed) => {
    // Its own window's: this page's stands still while the player's tab is in front of it.
    const view = media?.ownerDocument.defaultView;

    if (!media || !view) {
      return () => undefined;
    }

    let frame = 0;

    const follow = () => {
      view.cancelAnimationFrame(frame);
      changed();

      if (!media.paused) {
        frame = view.requestAnimationFrame(follow);
      }
    };

    JUMPS.forEach(type => media.addEventListener(type, follow));
    follow();

    return () => {
      view.cancelAnimationFrame(frame);
      JUMPS.forEach(type => media.removeEventListener(type, follow));
    };
  },
  () => read(media?.currentTime ?? 0),
);
