import { useEffect, useState } from 'react';
import type { Shelf } from '../../../core/chat/Shelf.ts';
import { useT } from '../../../hooks/useT.ts';
import { chatPeriods } from '../../../store/thunks/pages/chatPeriods.ts';
import { chatSpan } from '../../../store/thunks/pages/chatSpan.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Calendar, type CalendarMonth } from '../../../ui/Calendar/Calendar.tsx';
import { CalendarView } from '../../../ui/Calendar/CalendarView.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { Period } from '../../../utils/Period.ts';
import { periodAfter } from '../../../utils/periodAfter.ts';
import { startOfDay } from '../../../utils/startOfDay.ts';
import styles from './DateDialog.module.css';

type Props = {
  convKey: string;
  // Only one of the chat's lists, whose months are chosen, not its days.
  shelf?: Shelf;
  // The day (or month) whose label was tapped: the calendar opens on it, with it marked.
  at: number;
  onClose: () => void;
  // Goes to the day (or month) that starts then and closes the window once there. Nothing can be chosen meanwhile.
  onPick: (start: number) => Promise<void>;
};

type Span = { first: number; last: number };

const monthOf = (at: number): CalendarMonth => ({ year: new Date(at).getFullYear(), month: new Date(at).getMonth() });

// What a view needs found: the days of its month, the months of its year, or every year with messages.
const askFor = (view: CalendarView, month: CalendarMonth, span: Span) => {
  if (view === CalendarView.Days) {
    const from = new Date(month.year, month.month, 1).getTime();

    return { from, to: periodAfter(from, Period.Month), period: Period.Day };
  }

  if (view === CalendarView.Months) {
    const from = new Date(month.year, 0, 1).getTime();

    return { from, to: periodAfter(from, Period.Year), period: Period.Month };
  }

  return {
    from: new Date(new Date(span.first).getFullYear(), 0, 1).getTime(),
    to: periodAfter(span.last, Period.Year),
    period: Period.Year,
  };
};

const keyOf = ({ period, from }: { period: Period; from: number }) => `${period}:${from}`;

// Where a list's calendar starts: at the years, as it is there to go far back, unless there is only one.
const listView = ({ first, last }: Span) => (
  monthOf(first).year === monthOf(last).year ? CalendarView.Months : CalendarView.Years
);

// Going to a date in a chat: a calendar where only the days (months, years) with messages can be chosen, between its
// first and last months. In one of its lists: to a month. They come from the saved data where not all of the chat is
// loaded, a view at a time.
export const DateDialog = ({ convKey, shelf, at, onClose, onPick }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [chosenView, setView] = useState<CalendarView | null>(null);
  const [month, setMonth] = useState(() => monthOf(at));
  const [span, setSpan] = useState<Span | null>(null);
  // What was found, for the view and month it was asked for (another one's is none of this one's).
  const [found, setFound] = useState<{ key: string; open: Set<number> } | null>(null);
  const [going, setGoing] = useState(false);
  const view = chosenView ?? (shelf === undefined || !span ? CalendarView.Days : listView(span));
  const asked = span && askFor(view, month, span);
  const key = asked ? keyOf(asked) : '';

  useEffect(() => {
    dispatch(chatSpan(convKey, shelf))
      .catch((err: unknown) => {
        console.warn('The chat could not be read', err);

        return null;
      })
      .then(found => setSpan(found ?? { first: at, last: at }));
  }, [dispatch, convKey, shelf, at]);

  useEffect(() => {
    if (!span) {
      return undefined;
    }

    let live = true;
    const wanted = askFor(view, month, span);

    dispatch(chatPeriods(convKey, wanted.from, wanted.to, wanted.period, shelf))
      .catch((err: unknown) => {
        console.warn('The chat could not be read', err);

        return new Set<number>();
      })
      .then((open) => {
        if (live) {
          setFound({ key: keyOf(wanted), open });
        }
      });

    return () => {
      live = false;
    };
  }, [dispatch, convKey, shelf, view, month, span]);

  const pick = (start: number) => {
    setGoing(true);
    onPick(start)
      .catch((err: unknown) => console.warn('The chat could not be read', err))
      .finally(() => setGoing(false));
  };

  return (
    <Dialog title={t(shelf === undefined ? 'chat.goToDate' : 'calendar.chooseMonth')} busy={going} onClose={onClose}>
      <div className={styles.body}>
        {(shelf === undefined || span) && (
          <Calendar
            by={shelf === undefined ? Period.Day : Period.Month}
            view={view}
            onView={setView}
            month={month}
            onMonth={setMonth}
            first={monthOf(span?.first ?? at)}
            last={monthOf(span?.last ?? at)}
            open={going || found?.key !== key ? null : found.open}
            selected={startOfDay(at)}
            onPick={pick}
          />
        )}
      </div>
    </Dialog>
  );
};
