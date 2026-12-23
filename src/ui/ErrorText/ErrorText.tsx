import type { ReactNode } from 'react';
import styles from './ErrorText.module.css';

type Props = {
  // For the field it is about to point at (aria-describedby).
  id?: string;
  children: ReactNode;
};

// What went wrong, in red: read out by screen readers as soon as it shows.
export const ErrorText = ({ id, children }: Props) => <p id={id} className={styles.error} role="alert">{children}</p>;
