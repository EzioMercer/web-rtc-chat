import { cx } from '../../utils/cx.ts';
import styles from './DeliveryMark.module.css';
import { useT } from '../../hooks/useT.ts';

type Props = {
  // Not confirmed by the other side yet.
  pending?: boolean;
  // Pending, and the connection took it.
  sent?: boolean;
  // Pending, and a connection took it before: it goes again.
  tried?: boolean;
  // Delivered, and they have seen it (see SeenMark).
  seen?: boolean;
  className?: string;
};

// Drawn in a 18 x 12 box. The second check of "delivered" sits right of the first, its short stroke hidden behind it,
// as in other messengers.
const SHAPES = {
  sent: 'M2.5 6.5l3 3 7-7.5',
  delivered: 'M1 6.5l3 3 7-7.5M8.6 8.4l1.1 1.1 7-7.5',
  // A clock: not sent yet.
  waiting: 'M9 1.5a4.5 4.5 0 1 0 0 9a4.5 4.5 0 1 0 0-9zM9 3.6v2.6l1.7 1',
  // Going round again: it goes again when the connection opens.
  again: 'M12.9 4.2A4.4 4.4 0 1 0 13.4 7M13.2 1.6v2.8h-2.8',
};

// Where one of our messages is: a clock (never left), an arrow round (went out before and goes again), ✓ sent, ✓✓
// delivered, or ✓✓ in colour and thicker once they have seen it (not by colour alone: not everyone sees it).
export const DeliveryMark = ({ pending, sent, tried, seen, className }: Props) => {
  const t = useT();
  const read = !pending && seen === true;

  const shape = (): [string, string] => {
    if (read) {
      return [SHAPES.delivered, t('delivery.read')];
    }

    if (!pending) {
      return [SHAPES.delivered, t('delivery.delivered')];
    }

    if (sent) {
      return [SHAPES.sent, t('delivery.sent')];
    }

    return tried ? [SHAPES.again, t('delivery.again')] : [SHAPES.waiting, t('delivery.waiting')];
  };

  const [path, label] = shape();

  return (
    <span
      className={cx(styles.mark, read && styles.read, className)}
      role="img"
      title={label}
      aria-label={label}
    >
      <svg
        width="1.125rem"
        height="0.75rem"
        viewBox="0 0 18 12"
        fill="none"
        stroke="currentColor"
        strokeWidth={read ? 2.4 : 1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </span>
  );
};
