import type { ReactNode } from 'react';
import styles from './Hidden.module.css';

type Props = {
  id?: string;
  children: ReactNode;
};

// Words only screen readers get, for what is said by a place or a colour on the screen. Never copied with the text
// around them.
export const Hidden = ({ id, children }: Props) => <span id={id} className={styles.hidden}>{children}</span>;
