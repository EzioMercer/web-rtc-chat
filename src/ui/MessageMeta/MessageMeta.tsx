import type { ComponentProps } from 'react';
import { cx } from '../../utils/cx.ts';
import { DeliveryMark } from '../DeliveryMark/DeliveryMark.tsx';
import styles from './MessageMeta.module.css';
import { useFormat } from '../../hooks/useFormat.ts';
import { useT } from '../../hooks/useT.ts';
import { startOfDay } from '../../utils/startOfDay.ts';

type Props = {
  // When it was written, on this device's clock.
  at: number;
  // Edited: when it last was (see Edits).
  editedAt?: number;
  // Ours: where it is (see DeliveryMark). Theirs have none.
  mark?: ComponentProps<typeof DeliveryMark>;
  // Over a picture or map: on a dark pill, so it can be read on anything.
  overlay?: boolean;
  className?: string;
};

// The time a message was written, then "edited" and when if it was, and, for ours, where it is: in the bubble's bottom
// right corner. An edit on another day than the message says its date too.
export const MessageMeta = ({ at, editedAt, mark, overlay, className }: Props) => {
  const format = useFormat();
  const t = useT();
  const editedWhen = editedAt === undefined
    ? ''
    : startOfDay(editedAt) === startOfDay(at)
      ? format.time(editedAt)
      : `${format.date(editedAt, false)} ${format.time(editedAt)}`;

  return (
    <span className={cx(styles.meta, overlay && styles.overlay, className)}>
      <time dateTime={new Date(at).toISOString()}>{format.time(at)}</time>
      {/* The spaces keep the words apart where only the text is read: a screen reader, a copy. */}
      {editedAt !== undefined && ' '}
      {editedAt !== undefined && (
        <time className={styles.edited} dateTime={new Date(editedAt).toISOString()}>
          {t('chat.edited', { time: editedWhen })}
        </time>
      )}
      {mark && ' '}
      {mark && <DeliveryMark {...mark} />}
    </span>
  );
};
