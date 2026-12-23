import type { ReactNode } from 'react';
import styles from './Status.module.css';

type Props = {
  className?: string;
  // Nothing to say: false or null.
  children: ReactNode;
};

// A line that comes and goes ("Nothing found", "Saved"), read out by screen readers when it comes. Its place is always
// on the page: many don't read one that comes along with its words. Empty, it takes no room.
export const Status = ({ className, children }: Props) => (
  <div className={styles.status} role="status">{children ? <p className={className}>{children}</p> : null}</div>
);
