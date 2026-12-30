import { useEffect, useRef, useState } from 'react';
import { useHasKeyboard } from '../../../hooks/useHasKeyboard.ts';
import { useT } from '../../../hooks/useT.ts';
import type { NoteRef } from '../../../store/speech/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { PlayMark } from '../../../ui/PlayMark/PlayMark.tsx';
import type { Lit } from '../../chat/MessageRow/types.ts';
import { Captions } from '../Captions/Captions.tsx';
import { NARROW, WIDE } from '../config.ts';
import { PlayerMenu } from '../PlayerMenu/PlayerMenu.tsx';
import { PlayerTime } from '../PlayerTime/PlayerTime.tsx';
import { startPlayer } from '../startPlayer.ts';
import { Timeline } from '../Timeline/Timeline.tsx';
import { togglePlay } from '../togglePlay.ts';
import { useCaptions } from '../useCaptions.ts';
import { useGoTo } from '../useGoTo.ts';
import { useMediaValue } from '../useMediaValue.ts';
import { usePlayerKeys } from '../usePlayerKeys.ts';
import { useRoom } from '../useRoom.ts';
import { VolumeControl } from '../VolumeControl/VolumeControl.tsx';
import styles from './SoundPlayer.module.css';

type Props = {
  // Null: not read yet.
  url: string | null;
  // The file's name: what it is called for screen readers.
  name: string;
  // The message it is in.
  note: NoteRef;
  // What a search found in it: it goes there, with its captions on.
  lit?: Lit;
  // It has a tab for itself, and starts by itself where the browser lets it.
  tab?: boolean;
};

// A sound with our own buttons, in the colours of the bubble it is in, and its captions under it.
export const SoundPlayer = ({ url, name, note, lit, tab = false }: Props) => {
  const t = useT();
  const look = useAppSelector(state => state.theme.look);
  const keyboard = useHasKeyboard();
  const ref = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const [media, setMedia] = useState<HTMLAudioElement | null>(null);
  const [menu, setMenu] = useState(false);
  const box = useRoom(ref);
  const playing = useMediaValue(media, player => !player.paused && !player.ended, false);
  const failed = useMediaValue(media, player => player.error !== null, false);
  const narrow = box.w < NARROW;
  const wide = box.w >= WIDE;
  const captions = useCaptions(note, media);

  useEffect(() => (media ? startPlayer(media) : undefined), [media]);

  useGoTo(media, lit?.range?.from, captions);

  const keyDown = usePlayerKeys({ media, alone: tab, onCaptions: captions.toggle });

  return (
    <>
      <div
        ref={ref}
        className={styles.player}
        role="group"
        aria-label={name}
        inert={!url}
        tabIndex={keyboard ? -1 : undefined}
        data-player=""
        onClick={e => e.stopPropagation()}
        onKeyDown={keyDown}
      >
        {/* Another one once it is read: the browser would keep playing the old address. */}
        <audio key={url} ref={setMedia} src={url ?? undefined} preload="metadata" autoPlay={tab} />
        <button
          className={styles.play}
          type="button"
          disabled={!url}
          aria-label={t(playing ? 'voice.pause' : 'player.play')}
          title={t(playing ? 'voice.pause' : 'player.play')}
          onClick={() => media && togglePlay(media)}
        >
          <PlayMark playing={playing} />
        </button>
        <div className={styles.body}>
          <Timeline media={media} />
          {failed
            ? <span className={styles.failed} role="alert">{t('player.cannot')}</span>
            : <span className={styles.time}><PlayerTime media={media} short={false} /></span>}
        </div>
        {!narrow && <VolumeControl media={media} variant={IconButtonVariant.Quiet} />}
        {wide && (
          <IconButton
            icon={captions.on ? 'captions' : 'captionsOff'}
            label={t(captions.on ? 'player.hideCaptions' : 'player.showCaptions')}
            variant={IconButtonVariant.Quiet}
            onClick={captions.toggle}
          />
        )}
        <IconButton
          ref={more}
          icon="more"
          label={t('chat.more')}
          variant={IconButtonVariant.Quiet}
          expanded={menu}
          onClick={() => setMenu(!menu)}
        />
        {menu && media && (
          // The page's own colours: the bubble's are for what lies on the bubble.
          <span data-theme={look}>
            <PlayerMenu
              media={media}
              anchor={() => more.current}
              withMute={narrow}
              withCaptions={!wide}
              note={note}
              captions={captions}
              onClose={() => setMenu(false)}
            />
          </span>
        )}
      </div>
      {captions.on && <Captions note={note} media={media} captions={captions} found={lit?.spans} />}
    </>
  );
};
