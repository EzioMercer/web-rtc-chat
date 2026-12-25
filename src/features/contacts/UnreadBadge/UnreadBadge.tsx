import { cx } from '../../../utils/cx.ts';
import styles from './UnreadBadge.module.css';

type Props = {
  count: number;
  // Of a snoozed chat: grey.
  quiet?: boolean;
};

// How many messages are unread in a row of the chat list, or an empty dot (0) for a chat marked as unread by hand. The
// row's own name says it to screen readers.
export const UnreadBadge = ({ count, quiet }: Props) => (
  <span className={cx(styles.badge, quiet && styles.quiet)} aria-hidden="true">{count || null}</span>
);
