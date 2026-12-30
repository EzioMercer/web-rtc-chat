import { useFormat } from '../../../hooks/useFormat.ts';
import { durationOf } from '../durationOf.ts';
import { useMediaValue } from '../useMediaValue.ts';
import styles from './PlayerTime.module.css';

type Props = {
  media: HTMLMediaElement | null;
  // Only where it is, where there is no room for how long it is.
  short: boolean;
};

// "0:42 / 3:05". Screen readers hear it from the timeline.
export const PlayerTime = ({ media, short }: Props) => {
  const format = useFormat();
  const position = useMediaValue(media, ({ currentTime }) => Math.floor(currentTime), 0);
  const duration = useMediaValue(media, durationOf, 0);

  return (
    <span className={styles.time} aria-hidden="true">
      {format.duration(position * 1000)}
      {!short && duration > 0 && ` / ${format.duration(duration * 1000)}`}
    </span>
  );
};
