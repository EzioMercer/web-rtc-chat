import { useEffect, useRef, useState } from 'react';
import { playOne } from '../../../core/media/playOne.ts';
import { cueMedia } from './cueMedia.ts';
import { loopMedia } from './loopMedia.ts';
import { moveMedia } from './moveMedia.ts';

// An iPhone's player may forget a moment gone to before it first played: further from it than this (ms), it goes there
// again.
const LOST_MS = 100;

export type NoteSound = ReturnType<typeof useNoteSound>;

// The sound of a voice or round video message: where it is (ms), and what moves it. `media`: its player, once it is on
// the page. `loops`: while nobody listens it plays over and over without sound (a round video), not `active`.
export const useNoteSound = (media: HTMLMediaElement | null, loops: boolean, duration: number) => {
  const [active, setActive] = useState(!loops);
  const [running, setRunning] = useState(false);
  const [position, setPosition] = useState(0);
  // Where it was before words of its text were selected; null while none are.
  const before = useRef<{ active: boolean; position: number } | null>(null);
  const playing = active && running;

  // Smooth progress while playing (the browser's own time event comes only a few times a second).
  useEffect(() => {
    if (!playing || !media) {
      return undefined;
    }

    let frame = 0;

    const tick = () => {
      setPosition(media.currentTime * 1000);
      frame = requestAnimationFrame(tick);
    };

    tick();

    return () => cancelAnimationFrame(frame);
  }, [playing, media]);

  const cue = (ms: number) => {
    const to = Math.min(duration, Math.max(0, ms));

    if (media) {
      cueMedia(media, to / 1000);
    }

    setActive(true);
    setPosition(to);
  };

  const rest = () => {
    setActive(!loops);
    setPosition(0);

    if (loops && media) {
      loopMedia(media);
    }
  };

  return {
    active,
    playing,
    position,
    // Of the player on the page.
    onPlay: () => setRunning(true),
    onPause: () => setRunning(false),
    onEnded: rest,
    // Opened again (it was far from the screen), or gone to before it was here.
    onLoaded: () => {
      if (media && active && position > 0) {
        moveMedia(media, position / 1000);
      }
    },
    toggle: () => {
      if (!media) {
        return;
      }

      before.current = null;

      if (playing) {
        media.pause();

        return;
      }

      if (!active) {
        cue(0);
      } else if (Math.abs(media.currentTime * 1000 - position) > LOST_MS) {
        moveMedia(media, position / 1000);
      }

      void playOne(media).catch(() => undefined);
    },
    // Goes to a moment: one playing plays on from there, any other waits there to be played.
    go: (ms: number) => {
      before.current = null;

      if (playing && media) {
        moveMedia(media, Math.min(duration, Math.max(0, ms)) / 1000);
      } else {
        cue(ms);
      }
    },
    // Words of its text are selected, the first of them said at `ms`: it waits there. One playing isn't moved: copying
    // some words would throw the listener to another place. Null, none any more: back to where it was, unless it was
    // played or moved since.
    choose: (ms: number | null) => {
      if (ms !== null) {
        if (!playing) {
          before.current = before.current ?? { active, position };
          cue(ms);
        }

        return;
      }

      const was = before.current;

      before.current = null;

      if (was && was.active) {
        cue(was.position);
      } else if (was) {
        rest();
      }
    },
  };
};
