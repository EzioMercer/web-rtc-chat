import { useEffect, useRef, useState } from 'react';
import { hasFileContent } from '../../../core/history/hasFileContent.ts';
import { type FileUrl, openFileUrl } from '../../../core/history/openFileUrl.ts';
import { hasContent } from '../../../core/chat/hasContent.ts';
import { FileError, type FileMessage } from '../../../core/chat/types.ts';
import { AppError } from '../../../core/i18n/AppError.ts';
import { isAwaited } from '../../../store/backup/isAwaited.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { scrollParent } from '../../../utils/scrollParent.ts';
import { KEEP_NEAR, OPEN_AHEAD } from '../config.ts';

type Opened = { url: string | null; error: FileError | null };

const CLOSED: Opened = { url: null, error: null };

// One that never played was moved on if it is further than this (seconds): an iPhone's player waits a moment after the
// start (see VideoPlayer).
const BEGUN = 0.01;

const stoppedHalfway = ({ currentTime, played, ended }: HTMLMediaElement) => (
  !ended && currentTime > (played.length ? 0 : BEGUN)
);

// Something in the bubble is playing, was stopped halfway or shows in a small window over others, or the keyboard is
// on it. A round video message's silent loop doesn't count: it starts again by itself.
const inUse = (element: HTMLElement) => {
  const player = element.querySelector<HTMLMediaElement>('video, audio');

  return element.contains(document.activeElement) || (
    player !== null
    && !(player.loop && player.muted)
    && (!player.paused || stoppedHalfway(player) || document.pictureInPictureElement === player)
  );
};

// The URL to show a file with. A saved file (from an earlier session) has none: it is decrypted only once it comes near
// the screen (a big video or sound as it is played: see openFileUrl), and freed when it is far from it again (unless
// it is being played) or no longer shown, so a long chat full of videos doesn't fill the memory. One with nothing to
// show (not `shown`: a zip, a PDF, see previewOf) is only checked: `error` says when its content is missing.
// `openable`: there is something to open or download. Put `ref` on the element that shows the file.
export const useFileUrl = (chat: string, file: FileMessage, shown: boolean) => {
  const ref = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(CLOSED);
  const awaited = useAppSelector(state => isAwaited(state.backup, chat, file.id));
  // Ours is saved as soon as it is chosen (see persistence), so one still to be sent shows too. One still to come from
  // a backup is opened once it is here.
  const has = hasContent(file);
  const saved = !awaited && !file.url && has;
  const { id, size, mime } = file;

  useEffect(() => {
    const element = ref.current;

    if (!saved || !element) {
      return undefined;
    }

    let address: FileUrl | null = null;
    // Being read, or it couldn't be: not read again.
    let read = false;
    let near = true;
    let stopped = false;

    const failed = (err: unknown) => setOpened({
      url: null,
      error: err instanceof AppError ? FileError.MissingOnDevice : FileError.NotOpened,
    });

    const free = () => {
      if (address && !near && !inUse(element)) {
        address.free();
        address = null;
        read = false;
        setOpened(CLOSED);
      }
    };

    const open = async () => {
      if (!shown) {
        if (!await hasFileContent(chat, id)) {
          throw new AppError('file.missing');
        }

        return;
      }

      const found = await openFileUrl(chat, { id, size, mime });

      if (stopped) {
        found.free();

        return;
      }

      address = found;
      setOpened({ url: found.url, error: null });
      // Scrolled far away meanwhile.
      free();
    };

    const root = scrollParent(element);
    const ahead = new IntersectionObserver((entries) => {
      if (entries.at(-1)?.isIntersecting && !read) {
        read = true;
        open().catch((err: unknown) => {
          if (!stopped) {
            failed(err);
          }
        });
      }
    }, { root, rootMargin: `${OPEN_AHEAD}px 0px` });
    const around = new IntersectionObserver((entries) => {
      near = entries.at(-1)?.isIntersecting ?? false;
      free();
    }, { root, rootMargin: `${KEEP_NEAR}px 0px` });

    ahead.observe(element);
    around.observe(element);
    // Heard on its way down: what a player says doesn't come up to the elements around it.
    element.addEventListener('ended', free, true);

    return () => {
      stopped = true;
      ahead.disconnect();
      around.disconnect();
      element.removeEventListener('ended', free, true);
      address?.free();
    };
  }, [saved, chat, id, size, mime, shown]);

  const error = saved ? opened.error : null;

  return {
    ref,
    url: file.url ?? opened.url,
    error,
    openable: error === null && has && (file.url !== null || saved),
  };
};
