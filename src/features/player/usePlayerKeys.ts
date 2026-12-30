import type { KeyboardEvent } from 'react';
import { VOLUME_STEP } from './config.ts';
import { jumpBy } from './jumpBy.ts';
import { setVolume } from './setVolume.ts';
import { toggleMuted } from './toggleMuted.ts';
import { togglePlay } from './togglePlay.ts';

type Options = {
  media: HTMLMediaElement | null;
  // It fills the screen or its tab: then up and down are its own too (in a chat they go from message to message).
  alone: boolean;
  // Full screen in and out, if it has one, and whether it is on.
  onFull?: () => void;
  full?: boolean;
  // Shows and hides its captions.
  onCaptions: () => void;
};

const FOCUSABLE = 'button, input, [tabindex="0"]';

// The keys of a player, wherever in it the focus is: Space or K plays and pauses, left and right jump, up and down make
// it louder and quieter, M turns the sound off, C shows the captions, F is full screen. Letters by their place on the
// keyboard, so they are the same keys in every alphabet.
export const usePlayerKeys = (
  { media, alone, onFull, full = false, onCaptions }: Options,
) => (e: KeyboardEvent<HTMLElement>) => {
  if (!media || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) {
    return;
  }

  const target = e.target as HTMLElement;
  // The volume's slider has keys of its own; a button is pressed by Space.
  const slider = target.closest('input') !== null;
  const button = target.closest('button') !== null;

  const louder = (by: number) => setVolume(media, (media.muted ? 0 : media.volume) + by);

  const acts: Record<string, (() => void) | false | undefined> = {
    Space: !button && (() => togglePlay(media)),
    KeyK: () => togglePlay(media),
    ArrowRight: !slider && (() => jumpBy(media, 1)),
    ArrowLeft: !slider && (() => jumpBy(media, -1)),
    ArrowUp: alone && !slider && (() => louder(VOLUME_STEP)),
    ArrowDown: alone && !slider && (() => louder(-VOLUME_STEP)),
    KeyM: () => toggleMuted(media),
    KeyC: onCaptions,
    KeyF: onFull,
    // The browser leaves its own full screen by itself.
    Escape: full && !target.ownerDocument.fullscreenElement && onFull,
  };
  const act = acts[e.code];

  if (act) {
    e.preventDefault();
    e.stopPropagation();
    act();

    return;
  }

  // In full screen the focus stays in it: what is behind can't be seen.
  if (full && e.code === 'Tab') {
    const stops = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(stop => stop.tabIndex >= 0);
    const next = stops.indexOf(target) + (e.shiftKey ? -1 : 1);

    if (!stops[next]) {
      e.preventDefault();
      stops.at(e.shiftKey ? -1 : 0)?.focus();
    }
  }
};
