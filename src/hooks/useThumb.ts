import { type RefObject, useEffect, useState } from 'react';
import type { FileMessage } from '../core/chat/types.ts';
import { loadThumb } from '../core/history/loadThumb.ts';
import { scrollParent } from '../utils/scrollParent.ts';

// A photo's or video's small picture is read, or made, once it is this near the screen (px), and let go of once it is
// farther.
export const THUMBS_NEAR = 1500;

// The address of a photo's or video's small picture (see loadThumb) while `ref`'s element is near the screen; null: not
// read yet, or it has none. `here`: its file is on this device.
export const useThumb = (
  chat: string,
  { id, size, mime }: FileMessage,
  here: boolean,
  ref: RefObject<HTMLElement | null>,
): string | null => {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    const element = ref.current;

    if (!here || !element) {
      return undefined;
    }

    let shown: string | null = null;
    // Of the one being read or shown; null: far from the screen.
    let reading: AbortController | null = null;

    const read = async (signal: AbortSignal) => {
      const thumb = await loadThumb(chat, { id, size, mime }, signal);

      if (thumb && !signal.aborted) {
        shown = URL.createObjectURL(thumb);
        setUrl(shown);
      }
    };

    const letGo = () => {
      reading?.abort();
      reading = null;

      if (shown) {
        URL.revokeObjectURL(shown);
        shown = null;
        setUrl(null);
      }
    };

    const observer = new IntersectionObserver((entries) => {
      if (!entries.at(-1)?.isIntersecting) {
        letGo();
      } else if (!reading) {
        reading = new AbortController();
        read(reading.signal).catch((err: unknown) => console.warn('A small picture could not be read', err));
      }
    }, { root: scrollParent(element), rootMargin: `${THUMBS_NEAR}px 0px` });

    observer.observe(element);

    return () => {
      observer.disconnect();
      letGo();
    };
  }, [chat, id, size, mime, here, ref]);

  return url;
};
