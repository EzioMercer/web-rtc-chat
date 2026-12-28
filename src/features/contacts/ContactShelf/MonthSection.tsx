import type { ReactNode } from 'react';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './ContactShelf.module.css';

type Props = {
  // When it starts.
  start: number;
  // Its name was tapped.
  onName: (start: number) => void;
  // Its name is out of Tab's way until the grid says otherwise (see MediaGrid).
  roving?: boolean;
  children: ReactNode;
};

// A month of a list: its name, which stays at the top while what is in it scrolls under it and opens the calendar, to
// go to another one.
export const MonthSection = ({ start, onName, roving = false, children }: Props) => {
  const t = useT();
  const format = useFormat();
  const date = new Date(start);

  return (
    <section className={styles.month}>
      <h3 className={styles.monthName}>
        <button
          type="button"
          title={t('calendar.chooseMonth')}
          tabIndex={roving ? -1 : undefined}
          onClick={() => onName(start)}
        >
          {format.monthYear(date.getFullYear(), date.getMonth())}
          <Icon name="chevronDown" size={16} />
        </button>
      </h3>
      {children}
    </section>
  );
};
