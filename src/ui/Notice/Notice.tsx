import type { ReactNode } from 'react';
import styles from './Notice.module.css';

type NoticeProps = {
  // The words: a bold title and a sentence after it.
  children: ReactNode;
  // Its buttons, at the end under the words.
  actions: ReactNode;
};

// A small box under the chat list telling about the app or the device (a new version, a wrong clock), with buttons.
export const Notice = ({ children, actions }: NoticeProps) => (
  <div className={styles.notice} role="status">
    <span>{children}</span>
    <div className={styles.actions}>{actions}</div>
  </div>
);
