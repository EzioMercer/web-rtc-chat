import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import type { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { VOLUME_STEP } from '../config.ts';
import { setVolume } from '../setVolume.ts';
import { toggleMuted } from '../toggleMuted.ts';
import { useMediaValue } from '../useMediaValue.ts';
import styles from './VolumeControl.module.css';

type Props = {
  media: HTMLMediaElement | null;
  variant: IconButtonVariant;
};

// Turns the sound off and on; with a mouse over it, or the keyboard on it, a slider before it says how loud: opening
// to that side, it leaves the button under the mouse. On a phone that is what its own buttons are for.
export const VolumeControl = ({ media, variant }: Props) => {
  const t = useT();
  const format = useFormat();
  const muted = useMediaValue(media, player => player.muted, false);
  const volume = useMediaValue(media, player => player.volume, 1);
  const level = muted ? 0 : volume;

  return (
    <span className={styles.volume}>
      <input
        className={styles.slider}
        type="range"
        min={0}
        max={1}
        step={VOLUME_STEP / 2}
        value={level}
        aria-label={t('player.volume')}
        aria-valuetext={`${format.number(Math.round(level * 100))}%`}
        onPointerDown={e => e.stopPropagation()}
        onChange={(e) => {
          if (media) {
            setVolume(media, Number(e.target.value));
          }
        }}
      />
      <IconButton
        icon={muted ? 'volumeOff' : 'volume'}
        label={t(muted ? 'player.unmute' : 'player.mute')}
        variant={variant}
        onClick={() => media && toggleMuted(media)}
      />
    </span>
  );
};
