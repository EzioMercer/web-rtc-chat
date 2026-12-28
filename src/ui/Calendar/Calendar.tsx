import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useFormat } from '../../hooks/useFormat.ts';
import { useRoving } from '../../hooks/useRoving.ts';
import { useT } from '../../hooks/useT.ts';
import { capitalize } from '../../utils/capitalize.ts';
import { cx } from '../../utils/cx.ts';
import { Period } from '../../utils/Period.ts';
import { IconButton } from '../IconButton/IconButton.tsx';
import styles from './Calendar.module.css';
import { CalendarView } from './CalendarView.ts';

// A month: its year, and its number from 0 (January).
export type CalendarMonth = { year: number; month: number };

type Props = {
  // What is chosen: a day (left out), or a month, with no days to go on to.
  by?: Period.Day | Period.Month;
  view: CalendarView;
  onView: (view: CalendarView) => void;
  // The month shown (in the months' view, its year).
  month: CalendarMonth;
  onMonth: (month: CalendarMonth) => void;
  // The first and last months there is anything to go to.
  first: CalendarMonth;
  last: CalendarMonth;
  // What can be chosen in this view: the starts of its days, months or years (see periodStart); null while they are
  // being found.
  open: Set<number> | null;
  // The day marked as the current one (its start), with its month and year.
  selected?: number;
  // The start of the day (or month) chosen.
  onPick: (start: number) => void;
};

const order = ({ year, month }: CalendarMonth) => year * 12 + month;

const step = ({ year, month }: CalendarMonth, by: number): CalendarMonth => {
  const date = new Date(year, month + by, 1);

  return { year: date.getFullYear(), month: date.getMonth() };
};

// Going to a date: one month's days in weeks, its first column the device's first weekday (Format.firstWeekday), with
// arrows to the months around it. Its title opens the year's months, whose title opens the years. Only what is in
// `open` can be chosen, and the arrows stop at `first` and `last`. By keyboard its days (months, years) are one Tab
// stop: arrows go between them, Page Up and Page Down to the month (the months' view: the year) before and after.
export const Calendar = (
  { by = Period.Day, view, onView, month, onMonth, first, last, open, selected, onPick }: Props,
) => {
  const t = useT();
  const format = useFormat();
  const picked = selected === undefined ? null : new Date(selected);

  const grid = useRef<HTMLDivElement>(null);
  const keys = useRoving(grid, 'button');
  // Another month or view came from the keyboard inside the grid, whose buttons it takes away: the focus goes on in it.
  const stay = useRef(false);

  useEffect(() => {
    if (stay.current && open !== null) {
      stay.current = false;
      grid.current?.querySelector<HTMLElement>('button[tabindex="0"]')?.focus();
    }
  });

  const can = (start: number) => open?.has(start) ?? false;

  const cell = (key: number, start: number, label: string, name: string, current: boolean, choose: () => void) => (
    <button
      key={key}
      type="button"
      className={cx(
        styles.cell,
        view === CalendarView.Days && styles.day,
        can(start) && styles.open,
        current && styles.selected,
      )}
      disabled={!can(start)}
      aria-label={name}
      aria-current={current ? 'date' : undefined}
      tabIndex={-1}
      onClick={() => {
        stay.current = grid.current?.contains(document.activeElement) ?? false;
        choose();
      }}
    >
      {label}
    </button>
  );

  let title: ReactNode;
  let cells: ReactNode[];
  let back: { label: string; can: boolean; by: number } | null = null;
  let ahead: { label: string; can: boolean; by: number } | null = null;

  if (view === CalendarView.Days) {
    const start = new Date(month.year, month.month, 1);
    const count = new Date(month.year, month.month + 1, 0).getDate();
    const blanks = (start.getDay() - format.firstWeekday + 7) % 7;

    title = (
      <button
        type="button"
        className={styles.title}
        title={t('calendar.chooseMonth')}
        onClick={() => onView(CalendarView.Months)}
      >
        {format.monthYear(month.year, month.month)}
      </button>
    );
    back = { label: t('calendar.previousMonth'), can: order(month) > order(first), by: -1 };
    ahead = { label: t('calendar.nextMonth'), can: order(month) < order(last), by: 1 };
    cells = [
      ...Array.from({ length: 7 }, (_, i) => (
        <span key={`weekday-${i}`} className={styles.weekday}>
          {format.weekday((format.firstWeekday + i) % 7)}
        </span>
      )),
      ...Array.from({ length: blanks }, (_, i) => <span key={`blank-${i}`} />),
      ...Array.from({ length: count }, (_, i) => {
        const day = new Date(month.year, month.month, i + 1).getTime();

        return cell(day, day, format.number(i + 1), format.date(day, true), day === selected, () => onPick(day));
      }),
    ];
  } else if (view === CalendarView.Months) {
    title = (
      <button
        type="button"
        className={styles.title}
        title={t('calendar.chooseYear')}
        onClick={() => onView(CalendarView.Years)}
      >
        {format.year(month.year)}
      </button>
    );
    back = { label: t('calendar.previousYear'), can: month.year > first.year, by: -12 };
    ahead = { label: t('calendar.nextYear'), can: month.year < last.year, by: 12 };
    cells = Array.from({ length: 12 }, (_, i) => {
      const start = new Date(month.year, i, 1).getTime();

      return cell(
        i,
        start,
        capitalize(format.month(i), format.language),
        format.monthYear(month.year, i),
        picked?.getFullYear() === month.year && picked.getMonth() === i,
        () => {
          if (by === Period.Month) {
            onPick(start);
          } else {
            onMonth({ year: month.year, month: i });
            onView(CalendarView.Days);
          }
        },
      );
    });
  } else {
    title = <span className={styles.title}>{`${format.year(first.year)} – ${format.year(last.year)}`}</span>;
    cells = Array.from({ length: last.year - first.year + 1 }, (_, i) => {
      const year = first.year + i;

      const choose = () => {
        onMonth({ year, month: month.month });
        onView(CalendarView.Months);
      };

      const name = format.year(year);

      return cell(year, new Date(year, 0, 1).getTime(), name, name, picked?.getFullYear() === year, choose);
    });
  }

  const pageKeys = (e: KeyboardEvent) => {
    const to = e.key === 'PageUp' ? back : e.key === 'PageDown' ? ahead : null;

    if (to) {
      e.preventDefault();
    }

    if (to?.can) {
      stay.current = true;
      onMonth(step(month, to.by));
    } else {
      keys.onKeyDown(e);
    }
  };

  const arrow = (icon: 'chevronLeft' | 'chevronRight', to: typeof back) => (to
    ? <IconButton icon={icon} label={to.label} disabled={!to.can} onClick={() => onMonth(step(month, to.by))} />
    : <span className={styles.noArrow} />);

  return (
    <div className={styles.calendar}>
      <div className={styles.head}>
        {arrow('chevronLeft', back)}
        <span aria-live="polite">{title}</span>
        {arrow('chevronRight', ahead)}
      </div>
      <div
        ref={grid}
        role="group"
        className={cx(styles.grid, view !== CalendarView.Days && styles.wide, open === null && styles.waiting)}
        aria-busy={open === null}
        onFocus={keys.onFocus}
        onKeyDown={pageKeys}
      >
        {cells}
      </div>
    </div>
  );
};
