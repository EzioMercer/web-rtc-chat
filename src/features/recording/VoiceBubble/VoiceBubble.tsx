import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { playOne } from '../../../core/media/playOne.ts';
import { type FileMessage, FileStatus } from '../../../core/chat/types.ts';
import { cx } from '../../../utils/cx.ts';
import styles from './VoiceBubble.module.css';
import { useT } from '../../../hooks/useT.ts';
import { useRestoringText } from '../../../hooks/useRestoringText.ts';
import { fileErrorText } from '../../chat/fileErrorText.ts';
import { useFormat } from '../../../hooks/useFormat.ts';

type Props = {
  chat: string;
  file: FileMessage;
  // Keeps the words under the bars clear of the time in the bubble's corner.
  room: ReactNode;
};

// Bars shown when the sender's app sent no waveform.
const FLAT = Array.from({ length: 40 }, () => 4);

// How far an arrow key jumps in the message: this many seconds, less in a short one.
const JUMP_SECONDS = 5;

// A voice message: play button, waveform (tap it to jump; by keyboard, the arrow keys, Home and End), and the time.
export const VoiceBubble = ({ chat, file, room }: Props) => {
  const restoring = useRestoringText(chat, file.id);
  const t = useT();
  const format = useFormat();
  const { url, note, status, transferred, size, from, error } = file;
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  // Seconds played.
  const [position, setPosition] = useState(0);
  const duration = (note?.duration ?? 0) / 1000;
  const bars = note?.wave?.length ? note.wave : FLAT;
  const played = duration ? Math.min(1, position / duration) : 0;
  const percent = size ? Math.round((transferred / size) * 100) : 100;

  // Smooth progress while playing (the browser's own time event comes only a few times a second).
  useEffect(() => {
    const audio = audioRef.current;

    if (!playing || !audio) {
      return undefined;
    }

    let frame = 0;

    const tick = () => {
      setPosition(audio.currentTime);
      frame = requestAnimationFrame(tick);
    };

    tick();

    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const toggle = () => {
    const audio = audioRef.current;

    if (!audio) {
      return;
    }

    if (audio.paused) {
      void playOne(audio).catch(() => undefined);
    } else {
      audio.pause();
    }
  };

  const seek = (seconds: number) => {
    const audio = audioRef.current;

    if (audio && duration) {
      audio.currentTime = Math.min(duration, Math.max(0, seconds));
      setPosition(audio.currentTime);
    }
  };

  const seekTo = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();

    seek(((e.clientX - rect.left) / rect.width) * duration);
  };

  const seekBy = (e: KeyboardEvent) => {
    const step = Math.min(JUMP_SECONDS, duration / 10);
    const to = {
      ArrowRight: position + step,
      ArrowUp: position + step,
      ArrowLeft: position - step,
      ArrowDown: position - step,
      Home: 0,
      End: duration,
    }[e.key];

    if (to !== undefined) {
      e.preventDefault();
      seek(to);
    }
  };

  const meta = () => {
    if (restoring !== null) {
      return restoring;
    }

    if (file.queued) {
      return `◷ ${t('file.turn')}`;
    }

    if (status === FileStatus.Transferring) {
      return t(from === 'me' ? 'file.sending' : 'file.receiving', { percent });
    }

    if (status === FileStatus.Failed) {
      return <span className={styles.failed}>{fileErrorText(t, error)}</span>;
    }

    if (status === FileStatus.Waiting) {
      return file.tried ? `↻ ${t('file.again')}` : `◷ ${t('file.waiting')}`;
    }

    return format.duration((playing || position > 0 ? position : duration) * 1000);
  };

  return (
    <div className={styles.voice}>
      {url && (
        <audio
          ref={audioRef}
          src={url}
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPosition(0)}
        />
      )}
      <button
        className={styles.play}
        type="button"
        disabled={!url}
        aria-label={t(playing ? 'voice.pause' : 'voice.play')}
        onClick={toggle}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={playing ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l14 8-14 8z'} />
        </svg>
      </button>
      <div className={styles.body}>
        <div
          className={styles.wave}
          role="slider"
          tabIndex={url ? 0 : -1}
          aria-label={t('voice.position')}
          aria-disabled={!url}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(position)}
          aria-valuetext={`${format.duration(position * 1000)} / ${format.duration(duration * 1000)}`}
          onPointerDown={seekTo}
          onKeyDown={seekBy}
        >
          {bars.map((level, i) => (
            <span
              // The bars never change order, so their place is their key.
              key={i}
              className={cx(styles.bar, (i + 0.5) / bars.length <= played && styles.played)}
              style={{ height: `${3 + level * 0.7}px` }}
            />
          ))}
        </div>
        <span className={styles.meta}>
          {meta()}
          {room}
        </span>
      </div>
    </div>
  );
};
