import type { ReactNode } from 'react';
import styles from './NoteState.module.css';

type Props = {
  children: ReactNode;
  onClick: () => void;
};

// Something to do, among the words of a line in a bubble: the press is its own, not the bubble's.
export const LineButton = ({ children, onClick }: Props) => (
  <button
    className={styles.button}
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onClick();
    }}
  >
    {children}
  </button>
);
