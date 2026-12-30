import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { Menu } from '../../../ui/Menu/Menu.tsx';
import { MenuItem } from '../../../ui/Menu/MenuItem.tsx';
import { cx } from '../../../utils/cx.ts';
import { canFloat } from '../canFloat.ts';
import { SPEEDS } from '../config.ts';
import { setSpeed } from '../setSpeed.ts';
import { toggleFloat } from '../toggleFloat.ts';
import { toggleMuted } from '../toggleMuted.ts';
import { useMediaValue } from '../useMediaValue.ts';
import styles from './PlayerMenu.module.css';

type Props = {
  media: HTMLMediaElement;
  anchor: () => HTMLElement | null;
  // The sound is turned off and on here: the player has no room for its button.
  withMute: boolean;
  onClose: () => void;
};

const isVideo = (media: HTMLMediaElement): media is HTMLVideoElement => media.tagName === 'VIDEO';

// What else a player can do: how fast it plays, a video in a small window over other programs.
export const PlayerMenu = ({ media, anchor, withMute, onClose }: Props) => {
  const t = useT();
  const format = useFormat();
  const video = isVideo(media) && canFloat(media) ? media : null;
  const floating = useMediaValue(media, player => player.ownerDocument.pictureInPictureElement === player, false);
  const rate = useMediaValue(media, player => player.playbackRate, 1);
  const muted = useMediaValue(media, player => player.muted, false);

  const choose = (act: () => void) => () => {
    onClose();
    act();
  };

  return (
    <Menu label={t('chat.more')} anchor={anchor} end onClose={onClose}>
      <div className={styles.group} role="group" aria-label={t('player.speed')}>
        <span className={styles.label} aria-hidden="true">{t('player.speed')}</span>
        <div className={styles.speeds}>
          {SPEEDS.map(speed => (
            <button
              key={speed}
              className={cx(styles.speed, rate === speed && styles.chosen)}
              type="button"
              role="menuitemradio"
              aria-checked={rate === speed}
              tabIndex={-1}
              onClick={choose(() => setSpeed(media, speed))}
            >
              {`${format.number(speed)}×`}
            </button>
          ))}
        </div>
      </div>
      {withMute && (
        <MenuItem
          icon={muted ? 'volume' : 'volumeOff'}
          onPick={choose(() => toggleMuted(media))}
        >
          {t(muted ? 'player.unmute' : 'player.mute')}
        </MenuItem>
      )}
      {video && (
        <MenuItem icon="float" onPick={choose(() => toggleFloat(video))}>
          {t(floating ? 'call.closeFloat' : 'call.openFloat')}
        </MenuItem>
      )}
    </Menu>
  );
};
