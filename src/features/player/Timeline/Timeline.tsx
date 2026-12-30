import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { cx } from '../../../utils/cx.ts';
import { durationOf } from '../durationOf.ts';
import { jumpBy } from '../jumpBy.ts';
import { jumpTo } from '../jumpTo.ts';
import { useMediaValue } from '../useMediaValue.ts';
import { usePosition } from '../usePosition.ts';
import styles from './Timeline.module.css';

type Props = {
  media: HTMLMediaElement | null;
  // How wide what `frame` draws is (px), so it stays inside the player.
  frameWidth?: number;
  // What is at the moment pointed at (seconds), shown above the timeline with its time.
  frame?: (at: number) => ReactNode;
};

// How much of it is here to be played without waiting, from where it is (seconds).
const readUpTo = ({ buffered, currentTime }: HTMLMediaElement) => {
  for (let i = 0; i < buffered.length; i += 1) {
    if (buffered.start(i) <= currentTime && buffered.end(i) >= currentTime) {
      return buffered.end(i);
    }
  }

  return 0;
};

// Where it is, as a line to press or drag: it goes there once let go of. The time of the moment pointed at, with the
// frame of a video, is over the dot while that is dragged, and over a mark of its own where a mouse only points. By
// keyboard the arrow keys, Home and End. From left to right in every language, as on any player.
export const Timeline = ({ media, frameWidth = 0, frame }: Props) => {
  const t = useT();
  const format = useFormat();
  const duration = useMediaValue(media, durationOf, 0);
  const read = useMediaValue(media, readUpTo, 0);
  const position = usePosition(media, seconds => seconds);
  // The moment pointed at (seconds), and whether it is being dragged there.
  const [pointed, setPointed] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const share = (seconds: number) => (duration ? Math.min(1, seconds / duration) * 100 : 0);

  const at = dragging && pointed !== null ? pointed : position;

  const momentOf = (e: PointerEvent<HTMLElement>) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();

    return Math.min(1, Math.max(0, (e.clientX - left) / width)) * duration;
  };

  const down = (e: PointerEvent<HTMLElement>) => {
    // Neither the message's menu (held) nor its reply (swiped): this press is the timeline's.
    e.stopPropagation();

    if (duration && e.isPrimary && e.button === 0) {
      e.currentTarget.setPointerCapture(e.pointerId);
      setPointed(momentOf(e));
      setDragging(true);
    }
  };

  const move = (e: PointerEvent<HTMLElement>) => {
    if (duration && (dragging || e.pointerType === 'mouse')) {
      setPointed(momentOf(e));
    }
  };

  const up = (e: PointerEvent<HTMLElement>) => {
    if (dragging && media) {
      jumpTo(media, momentOf(e));
    }

    setDragging(false);

    // Nothing points at it once a finger is gone.
    if (e.pointerType !== 'mouse') {
      setPointed(null);
    }
  };

  const leave = () => {
    if (!dragging) {
      setPointed(null);
    }
  };

  const cancel = () => {
    setDragging(false);
    setPointed(null);
  };

  const keyDown = (e: KeyboardEvent) => {
    const jumps: Record<string, (player: HTMLMediaElement) => void> = {
      ArrowRight: player => jumpBy(player, 1),
      ArrowUp: player => jumpBy(player, 1),
      ArrowLeft: player => jumpBy(player, -1),
      ArrowDown: player => jumpBy(player, -1),
      Home: player => jumpTo(player, 0),
      End: player => jumpTo(player, duration),
    };
    const jump = jumps[e.key];

    if (jump && media && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault();
      jump(media);
    }
  };

  const time = (seconds: number) => format.duration(seconds * 1000);

  return (
    <div
      className={cx(styles.timeline, dragging && styles.dragging)}
      role="slider"
      tabIndex={0}
      aria-label={t('player.position')}
      aria-disabled={!duration}
      aria-valuemin={0}
      aria-valuemax={Math.floor(duration)}
      aria-valuenow={Math.floor(position)}
      aria-valuetext={`${time(position)} / ${time(duration)}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={leave}
      onPointerCancel={cancel}
      onKeyDown={keyDown}
    >
      <span className={styles.line}>
        <span className={styles.read} style={{ width: `${share(read)}%` }} />
        <span className={styles.played} style={{ width: `${share(at)}%` }} />
      </span>
      {pointed !== null && !dragging && <span className={styles.mark} style={{ left: `${share(pointed)}%` }} />}
      <span className={styles.knob} style={{ left: `${share(at)}%` }} />
      {pointed !== null && (
        <span className={styles.tip} style={{ '--at': `${share(pointed)}%` } as CSSProperties}>
          {frame && (
            <span className={styles.frame} style={{ '--wide': `${frameWidth}px` } as CSSProperties}>
              {frame(pointed)}
            </span>
          )}
          <span className={styles.time} style={{ '--letters': time(pointed).length } as CSSProperties}>
            {time(pointed)}
          </span>
        </span>
      )}
    </div>
  );
};
