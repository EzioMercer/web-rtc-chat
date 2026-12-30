import { useEffect, useEffectEvent } from 'react';
import { jumpTo } from './jumpTo.ts';
import type { useCaptions } from './useCaptions.ts';

// Goes where a search found something said (`from`, ms), and shows it in the captions. It isn't played: nobody asked
// for the sound.
export const useGoTo = (
  media: HTMLMediaElement | null,
  from: number | undefined,
  { on, toggle }: ReturnType<typeof useCaptions>,
) => {
  const show = useEffectEvent(() => {
    if (!on) {
      toggle();
    }
  });

  useEffect(() => {
    if (!media || from === undefined) {
      return undefined;
    }

    const go = () => jumpTo(media, from / 1000);

    show();

    // Before it is read it can't go anywhere.
    if (media.readyState >= media.HAVE_METADATA) {
      go();

      return undefined;
    }

    media.addEventListener('loadedmetadata', go, { once: true });

    return () => media.removeEventListener('loadedmetadata', go);
  }, [media, from]);
};
