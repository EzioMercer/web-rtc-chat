import { useSyncExternalStore } from 'react';

// Everything after which something of a player may be different.
const CHANGES = [
  'play',
  'playing',
  'pause',
  'ended',
  'waiting',
  'canplay',
  'seeking',
  'seeked',
  'timeupdate',
  'progress',
  'loadedmetadata',
  'durationchange',
  'volumechange',
  'ratechange',
  'error',
  'emptied',
  'resize',
  'enterpictureinpicture',
  'leavepictureinpicture',
];

// Something of a <video> or <audio> as it is now (`read`), followed as it changes; `none` while there is no player yet.
// Read as one number, yes or no, or text: only what draws it is drawn again, and only when it is another one.
export const useMediaValue = <T extends string | number | boolean>(
  media: HTMLMediaElement | null,
  read: (media: HTMLMediaElement) => T,
  none: T,
): T => useSyncExternalStore(
  (changed) => {
    CHANGES.forEach(type => media?.addEventListener(type, changed));

    return () => CHANGES.forEach(type => media?.removeEventListener(type, changed));
  },
  () => (media ? read(media) : none),
);
