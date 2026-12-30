import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { darkLook } from '../../../core/theme/darkLook.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useFullScreen } from '../../../hooks/useFullScreen.ts';
import { useHasKeyboard } from '../../../hooks/useHasKeyboard.ts';
import { useT } from '../../../hooks/useT.ts';
import type { NoteRef } from '../../../store/speech/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { PlayMark } from '../../../ui/PlayMark/PlayMark.tsx';
import { Spinner } from '../../../ui/Spinner/Spinner.tsx';
import { cx } from '../../../utils/cx.ts';
import { isAppleDevice } from '../../../utils/isAppleDevice.ts';
import type { Lit } from '../../chat/MessageRow/types.ts';
import {
  FIRST_MOMENT,
  FRAME_BOX,
  FRAME_BOX_FULL,
  LEAST_HEIGHT,
  LEAST_WIDTH,
  NARROW,
  WIDE,
  WAIT_SHOWN_MS,
} from '../config.ts';
import { Captions } from '../Captions/Captions.tsx';
import { durationOf } from '../durationOf.ts';
import { frameSize } from '../frameSize.ts';
import { FramePreview } from '../FramePreview/FramePreview.tsx';
import { PlayerMenu } from '../PlayerMenu/PlayerMenu.tsx';
import { PlayerTime } from '../PlayerTime/PlayerTime.tsx';
import { shapeOf } from '../shapeOf.ts';
import { startPlayer } from '../startPlayer.ts';
import { Timeline } from '../Timeline/Timeline.tsx';
import { togglePlay } from '../togglePlay.ts';
import { turnScreen } from '../turnScreen.ts';
import { useAwake } from '../useAwake.ts';
import { useCaptions } from '../useCaptions.ts';
import { useGoTo } from '../useGoTo.ts';
import { useLasting } from '../useLasting.ts';
import { useMediaValue } from '../useMediaValue.ts';
import { usePlayerKeys } from '../usePlayerKeys.ts';
import { useRoom } from '../useRoom.ts';
import { useTopLayer } from '../useTopLayer.ts';
import { VolumeControl } from '../VolumeControl/VolumeControl.tsx';
import styles from './VideoPlayer.module.css';

type Props = {
  url: string;
  // The file's name: what it is called for screen readers.
  name: string;
  // The message it is in.
  note: NoteRef;
  // What a search found in it: it goes there, with its captions on.
  lit?: Lit;
  // The box it is drawn in, once its size is known.
  place?: CSSProperties;
  // Its own size, once read.
  onSize?: (width: number, height: number) => void;
  // It has a tab for itself: it fills it, and starts by itself where the browser lets it.
  tab?: boolean;
};

const stop = (e: MouseEvent) => e.stopPropagation();

// A video with our own buttons. Before Play: its first frame, a play button and how long it is. Then they lie over its
// lower edge, and go away while it plays and nothing moves over it. A click plays and pauses, a double-click is full
// screen; on a phone a tap brings the buttons and puts them away, and the play button stays in the middle. Its captions
// are under it, or where it fills the screen, over its lower edge.
export const VideoPlayer = ({ url, name, note, lit, place, onSize, tab = false }: Props) => {
  const t = useT();
  const format = useFormat();
  const look = useAppSelector(state => darkLook(state.theme.look));
  const keyboard = useHasKeyboard();
  const ref = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  // The last press was a finger's.
  const touched = useRef(false);
  const [media, setMedia] = useState<HTMLVideoElement | null>(null);
  const [menu, setMenu] = useState(false);
  const { full, toggleFull } = useFullScreen(ref);
  const box = useRoom(ref);
  const { awake, wake, sleep } = useAwake();
  const playing = useMediaValue(media, player => !player.paused && !player.ended, false);
  // It has played, or was moved on.
  const started = useMediaValue(media, player => player.played.length > 0 || player.currentTime > FIRST_MOMENT, false);
  // Wants to go on, but what comes next isn't read yet.
  const waits = useMediaValue(media, player => !player.paused && player.readyState < player.HAVE_FUTURE_DATA
    && !player.error, false);
  const waiting = useLasting(waits, WAIT_SHOWN_MS);
  const failed = useMediaValue(media, player => player.error !== null, false);
  const duration = useMediaValue(media, durationOf, 0);
  const shape = useMediaValue(media, shapeOf, 0);
  const alone = full || tab;
  const small = !alone && (box.w < LEAST_WIDTH || box.h < LEAST_HEIGHT);
  const narrow = box.w < NARROW;
  const wide = box.w >= WIDE;
  const captions = useCaptions(note, media);
  const shown = !playing || awake || menu;
  const frame = frameSize(shape, alone ? FRAME_BOX_FULL : FRAME_BOX);

  useEffect(() => (media ? startPlayer(media) : undefined), [media]);
  useTopLayer(ref, full && !tab, toggleFull);
  useGoTo(media, lit?.range?.from, captions);

  useEffect(() => {
    if (full && media) {
      turnScreen(media);
    }
  }, [full, media]);

  const keyDown = usePlayerKeys({ media, alone, full, onFull: toggleFull, onCaptions: captions.toggle });

  const toggle = () => {
    if (media) {
      wake();
      togglePlay(media);
    }
  };

  const press = () => {
    if (touched.current && playing) {
      (awake ? sleep : wake)();
    } else {
      toggle();
    }
  };

  // The message under it neither opens its menu nor is swiped while the video fills the screen.
  const keepHeld = (e: PointerEvent | MouseEvent) => {
    if (full) {
      e.stopPropagation();
    }
  };

  return (
    <>
      <div
        ref={ref}
        className={cx(
          styles.player,
          captions.on && styles.captioned,
          alone && styles.alone,
          small && styles.small,
          started && styles.started,
          shown && styles.shown,
          playing && !awake && styles.still,
        )}
        style={alone ? undefined : place}
        role="group"
        aria-label={name}
        // On a phone nothing takes the focus from the text field (see useMessageKeys).
        tabIndex={keyboard ? -1 : undefined}
        data-player=""
        data-theme={look}
        onClick={stop}
        onContextMenu={keepHeld}
        onPointerDownCapture={(e) => {
          touched.current = e.pointerType !== 'mouse';
        }}
        onPointerDown={keepHeld}
        onPointerMove={e => e.pointerType === 'mouse' && wake()}
        onPointerLeave={e => e.pointerType === 'mouse' && sleep()}
        onKeyDown={(e) => {
          wake();
          keyDown(e);
        }}
      >
        <video
          ref={setMedia}
          className={styles.video}
          src={isAppleDevice() ? `${url}#t=${FIRST_MOMENT}` : url}
          playsInline
          autoPlay={tab}
          // Firefox (162 too) stays at the start of many videos that read only their beginning before Play. One read as
          // it is played (see openFileUrl) is only begun: many near the screen would be read far ahead.
          preload={url.startsWith('blob:') ? 'auto' : 'metadata'}
          onClick={press}
          onDoubleClick={() => !touched.current && toggleFull()}
          onLoadedMetadata={e => onSize?.(e.currentTarget.videoWidth, e.currentTarget.videoHeight)}
        />
        {waiting && (
          <span className={styles.waiting}>
            <span><Spinner label={t('common.loading')} size={36} /></span>
          </span>
        )}
        {!failed && (
          <button
            className={styles.play}
            type="button"
            aria-label={t(playing ? 'voice.pause' : 'player.play')}
            title={t(playing ? 'voice.pause' : 'player.play')}
            onClick={toggle}
          >
            <PlayMark playing={playing} size={24} />
          </button>
        )}
        {failed && <p className={styles.failed} role="alert">{t('player.cannot')}</p>}
        {!started && !failed && !small && duration > 0 && (
          <span className={styles.length} aria-hidden="true">{format.duration(duration * 1000)}</span>
        )}
        {!small && !failed && (
          <div className={styles.bar}>
            <Timeline
              media={media}
              frameWidth={frame.width}
              frame={at => <FramePreview url={url} at={at} {...frame} />}
            />
            <div className={styles.buttons}>
              <PlayerTime media={media} short={narrow} />
              <span className={styles.gap} />
              {!narrow && <VolumeControl media={media} variant={IconButtonVariant.Media} />}
              {wide && (
                <IconButton
                  icon={captions.on ? 'captions' : 'captionsOff'}
                  label={t(captions.on ? 'player.hideCaptions' : 'player.showCaptions')}
                  variant={IconButtonVariant.Media}
                  onClick={captions.toggle}
                />
              )}
              <IconButton
                ref={more}
                icon="more"
                label={t('chat.more')}
                variant={IconButtonVariant.Media}
                expanded={menu}
                onClick={() => setMenu(!menu)}
              />
              <IconButton
                icon={full ? 'minimize' : 'maximize'}
                label={t(full ? 'call.exitFull' : 'call.full')}
                variant={IconButtonVariant.Media}
                onClick={toggleFull}
              />
            </div>
          </div>
        )}
        {alone && captions.on && (
          <Captions note={note} media={media} captions={captions} over raised={shown && started} found={lit?.spans} />
        )}
        {menu && media && (
          <PlayerMenu
            media={media}
            anchor={() => more.current}
            withMute={narrow}
            withCaptions={!wide}
            note={note}
            captions={captions}
            onClose={() => setMenu(false)}
          />
        )}
      </div>
      {!alone && captions.on && <Captions note={note} media={media} captions={captions} found={lit?.spans} />}
    </>
  );
};
