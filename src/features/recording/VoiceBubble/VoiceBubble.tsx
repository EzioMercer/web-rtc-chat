import type { KeyboardEvent, PointerEvent, ReactNode, Ref } from 'react';
import type { FileMessage } from '../../../core/chat/types.ts';
import type { TimeRange } from '../../../core/speech/types.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { PlayMark } from '../../../ui/PlayMark/PlayMark.tsx';
import { cx } from '../../../utils/cx.ts';
import { placeByKey } from '../placeByKey.ts';
import type { NoteSound } from '../NoteBubble/useNoteSound.ts';
import styles from './VoiceBubble.module.css';

type Props = {
  file: FileMessage;
  sound: NoteSound;
  // Parts of the sound that stand out.
  marks: TimeRange[];
  // Its player, once it is on the page.
  mediaRef: Ref<HTMLAudioElement>;
  // Under the bars, and after them.
  meta: ReactNode;
  action: ReactNode;
};

// Bars shown when the sender's app sent no waveform.
const FLAT = Array.from({ length: 40 }, () => 4);

// A voice message's sound: play button, waveform (tap it to jump; by keyboard, the arrow keys, Home and End), and the
// time.
export const VoiceBubble = ({ file: { url, note }, sound, marks, mediaRef, meta, action }: Props) => {
  const t = useT();
  const format = useFormat();
  const { playing, position } = sound;
  const duration = note?.duration ?? 0;
  const bars = note?.wave?.length ? note.wave : FLAT;

  const part = (ms: number) => (duration ? Math.min(1, ms / duration) : 0);

  const seek = (ms: number) => {
    if (url && duration) {
      sound.go(ms);
    }
  };

  const seekTo = (e: PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();

    seek(((e.clientX - rect.left) / rect.width) * duration);
  };

  const seekBy = (e: KeyboardEvent) => {
    const to = placeByKey(e.key, position, duration);

    if (to !== undefined) {
      e.preventDefault();
      seek(to);
    }
  };

  return (
    <div className={styles.voice}>
      {url && (
        <audio
          ref={mediaRef}
          src={url}
          preload="metadata"
          onLoadedMetadata={sound.onLoaded}
          onPlay={sound.onPlay}
          onPause={sound.onPause}
          onEnded={sound.onEnded}
        />
      )}
      <button
        className={styles.play}
        type="button"
        disabled={!url}
        aria-label={t(playing ? 'voice.pause' : 'voice.play')}
        onClick={sound.toggle}
      >
        <PlayMark playing={playing} />
      </button>
      <div className={styles.body}>
        <div
          className={styles.wave}
          role="slider"
          tabIndex={url ? 0 : -1}
          aria-label={t('voice.position')}
          aria-disabled={!url}
          aria-valuemin={0}
          aria-valuemax={Math.round(duration / 1000)}
          aria-valuenow={Math.round(position / 1000)}
          aria-valuetext={`${format.duration(position)} / ${format.duration(duration)}`}
          onPointerDown={seekTo}
          onKeyDown={seekBy}
        >
          {marks.map(({ from, to }) => (
            <span
              key={from}
              className={styles.mark}
              style={{ left: `${part(from) * 100}%`, width: `${(part(to) - part(from)) * 100}%` }}
            />
          ))}
          {bars.map((level, i) => (
            <span
              // The bars never change order, so their place is their key.
              key={i}
              className={cx(styles.bar, (i + 0.5) / bars.length <= part(position) && styles.played)}
              style={{ height: `${3 + level * 0.7}px` }}
            />
          ))}
        </div>
        <span className={styles.meta}>{meta}</span>
      </div>
      {action}
    </div>
  );
};
