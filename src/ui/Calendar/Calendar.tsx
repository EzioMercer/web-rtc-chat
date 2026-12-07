import { useFormat } from '../../hooks/useFormat.ts';
import { useT } from '../../hooks/useT.ts';
import { cx } from '../../utils/cx.ts';
import { IconButton } from '../IconButton/IconButton.tsx';
import styles from './Calendar.module.css';

// A month: its year, and its number from 0 (January).
export type CalendarMonth = { year: number; month: number };

type Props = {
  month: CalendarMonth;
  onMonth: (month: CalendarMonth) => void;
  // Whether there is anything to go to before or after this month.
  canPrevious: boolean;
  canNext: boolean;
  // The days that can be chosen (their starts, see startOfDay); null while they are being found.
  days: Set<number> | null;
  // The day marked as the current one (its start), if it is in this month.
  selected?: number;
  onPick: (day: number) => void;
};

const step = ({ year, month }: CalendarMonth, by: number): CalendarMonth => {
  const date = new Date(year, month + by, 1);

  return { year: date.getFullYear(), month: date.getMonth() };
};

// One month's days in weeks, its first column the device's first weekday (see Format.firstWeekday), with arrows to
// the months around it. Only the days in `days` can be chosen.
export const Calendar = ({ month, onMonth, canPrevious, canNext, days, selected, onPick }: Props) => {
  const t = useT();
  const format = useFormat();
  const first = new Date(month.year, month.month, 1);
  const count = new Date(month.year, month.month + 1, 0).getDate();
  const blanks = (first.getDay() - format.firstWeekday + 7) % 7;
  const weekdays = Array.from({ length: 7 }, (_, i) => format.weekday((format.firstWeekday + i) % 7));

  return (
    <div className={styles.calendar}>
      <div className={styles.head}>
        <IconButton
          icon="chevronLeft"
          label={t('calendar.previousMonth')}
          disabled={!canPrevious}
          onClick={() => onMonth(step(month, -1))}
        />
        <span className={styles.title} aria-live="polite">{format.monthYear(month.year, month.month)}</span>
        <IconButton
          icon="chevronRight"
          label={t('calendar.nextMonth')}
          disabled={!canNext}
          onClick={() => onMonth(step(month, 1))}
        />
      </div>
      <div className={cx(styles.grid, days === null && styles.waiting)} aria-busy={days === null}>
        {weekdays.map(name => <span key={name} className={styles.weekday}>{name}</span>)}
        {Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const day = new Date(month.year, month.month, i + 1).getTime();
          const open = days?.has(day) ?? false;

          return (
            <button
              key={day}
              type="button"
              className={cx(styles.day, open && styles.open, day === selected && styles.selected)}
              disabled={!open}
              aria-label={format.date(day, true)}
              aria-current={day === selected ? 'date' : undefined}
              onClick={() => onPick(day)}
            >
              {format.number(i + 1)}
            </button>
          );
        })}
      </div>
    </div>
  );
};
