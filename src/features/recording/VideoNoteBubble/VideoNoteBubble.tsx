import { type ReactNode, useEffect, useRef } from 'react';
import type { FileMessage } from '../../../core/chat/types.ts';
import type { TimeRange } from '../../../core/speech/types.ts';
import { useRestoringText } from '../../../hooks/useRestoringText.ts';
import { useT } from '../../../hooks/useT.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { cx } from '../../../utils/cx.ts';
import { placeByKey } from '../placeByKey.ts';
import type { NoteSound } from '../NoteBubble/useNoteSound.ts';
import styles from './VideoNoteBubble.module.css';

type Props = {
  chat: string;
  file: FileMessage;
  sound: NoteSound;
  // Parts of it that stand out on its ring.
  marks: TimeRange[];
  // Its player, once it is on the page.
  mediaRef: (video: HTMLVideoElement | null) => void;
  // Under it, side by side.
  meta: ReactNode;
  action: ReactNode;
};

// The circle its ring is drawn on, as long as a percent count.
const RING = { cx: 50, cy: 50, r: 48.5, pathLength: 100 };

// A round video message. Like chat apps, it plays silently on a loop while on screen; a tap plays it from the start
// with sound (another tap pauses), and a ring shows how far it got. By
// keyboard, the left and right arrows go back and on in it.
export const VideoNoteBubble = ({ chat, file, sound, marks, mediaRef, meta, action }: Props) => {
  const t = useT();
  const restoring = useRestoringText(chat, file.id);
  const { url, note, transferred, size } = file;
  const { active, playing, position } = sound;
  const videoRef = useRef<HTMLVideoElement>(null);
  const duration = note?.duration ?? 0;
  const percent = size ? Math.round((transferred / size) * 100) : 100;

  const part = (ms: number) => (duration ? Math.min(1, ms / duration) * 100 : 0);

  // The silent loop runs only while the message is on screen.
  useEffect(() => {
    const video = videoRef.current;

    if (!video || !url) {
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        video.pause();
      } else if (video.muted) {
        void video.play().catch(() => undefined);
      }
    });

    observer.observe(video);

    return () => observer.disconnect();
  }, [url]);

  useEffect(() => {
    mediaRef(videoRef.current);

    return () => mediaRef(null);
  }, [url, mediaRef]);

  return (
    <div className={styles.note}>
      {url
        ? (
            <button
              className={cx(styles.circle, styles.ready)}
              type="button"
              aria-label={t(playing ? 'videoNote.pause' : 'videoNote.play')}
              onClick={sound.toggle}
              onKeyDown={(e) => {
                // Up and down go to the other messages, as from any button in one.
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  sound.go(placeByKey(e.key, position, duration) ?? 0);
                }
              }}
            >
              <video
                ref={videoRef}
                className={styles.video}
                src={url}
                muted
                loop
                playsInline
                preload="auto"
                onLoadedMetadata={sound.onLoaded}
                onPlay={sound.onPlay}
                onPause={sound.onPause}
                onEnded={sound.onEnded}
              />
              {(active || marks.length > 0) && duration > 0 && (
                <svg className={styles.ring} viewBox="0 0 100 100" aria-hidden="true">
                  {marks.map(({ from, to }) => (
                    <circle
                      key={from}
                      className={styles.mark}
                      {...RING}
                      style={{
                        strokeDasharray: `${Math.max(1, part(to) - part(from))} 100`,
                        strokeDashoffset: -part(from),
                      }}
                    />
                  ))}
                  {active && (
                    <circle className={styles.progress} {...RING} style={{ strokeDashoffset: 100 - part(position) }} />
                  )}
                </svg>
              )}
              {!active && (
                <span className={styles.muted} aria-hidden="true">
                  <Icon name="volumeOff" size={14} />
                </span>
              )}
            </button>
          )
        : (
            // Nothing to play yet, or ever: what it is, not a button.
            <span className={cx(styles.circle, styles.waiting)} role="img" aria-label={t('quote.video')}>
              {restoring === null ? `${percent}%` : null}
            </span>
          )}
      <span className={styles.meta}>
        {meta}
        {action}
      </span>
    </div>
  );
};
