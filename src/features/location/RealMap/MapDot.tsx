import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { cx } from '../../../utils/cx.ts';
import styles from './RealMap.module.css';

type Props = {
  // A live location: the person's picture in a ring, pulsing while it runs; else a pin.
  live?: { picture?: string | null; name?: string; running: boolean };
  // Where we are, while choosing what to send: a blue dot, as maps apps draw it, so it isn't taken for the pin (a
  // live location's picture instead).
  here?: boolean;
};

// A place on the real map, drawn like the pin on the drawn map.
export const MapDot = ({ live, here }: Props) => {
  if (here && !live) {
    return <span className={styles.here} />;
  }

  return live
    ? (
        <span className={cx(styles.livePin, live.running && styles.running, !live.running && styles.ended)}>
          <span className={styles.pulse} />
          <span className={styles.pulse} />
          <Avatar className={styles.face} picture={live.picture} name={live.name} size={34} />
        </span>
      )
    : (
        <span className={styles.pin}>
          <svg viewBox="0 0 32 42" width="30" height="40" aria-hidden="true">
            <path className={styles.pinBody} d="M16 41C16 41 30 26.5 30 15.5A14 14 0 0 0 2 15.5C2 26.5 16 41 16 41Z" />
            <circle className={styles.pinDot} cx="16" cy="15.5" r="5.5" />
          </svg>
        </span>
      );
};
