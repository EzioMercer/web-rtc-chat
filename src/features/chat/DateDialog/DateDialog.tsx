import { useEffect, useState } from 'react';
import { useT } from '../../../hooks/useT.ts';
import { chatPeriods } from '../../../store/thunks/pages/chatPeriods.ts';
import { chatSpan } from '../../../store/thunks/pages/chatSpan.ts';
import { findDay } from '../../../store/thunks/pages/findDay.ts';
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
  // The day whose label was tapped: the calendar opens on its month, with it marked.
  at: number;
  onClose: () => void;
  // A day was chosen: its first message, loaded (see findDay).
  onPick: (id: string) => void;
};

const monthOf = (at: number): CalendarMonth => ({ year: new Date(at).getFullYear(), month: new Date(at).getMonth() });

// What a view needs found: the days of its month, the months of its year, or every year with messages.
const askFor = (view: CalendarView, month: CalendarMonth, span: { first: number; last: number }) => {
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

// Going to a date in a chat: a calendar where only the days (months, years) with messages can be chosen, between its
// first and last months. They come from the saved data where not all of the chat is loaded, a view at a time.
export const DateDialog = ({ convKey, at, onClose, onPick }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [view, setView] = useState(CalendarView.Days);
  const [month, setMonth] = useState(() => monthOf(at));
  const [span, setSpan] = useState<{ first: number; last: number } | null>(null);
  // What was found, for the view and month it was asked for (another one's is none of this one's).
  const [found, setFound] = useState<{ key: string; open: Set<number> } | null>(null);
  const [going, setGoing] = useState(false);
  const asked = span && askFor(view, month, span);
  const key = asked ? keyOf(asked) : '';

  useEffect(() => {
    dispatch(chatSpan(convKey))
      .then(setSpan)
      .catch((err: unknown) => console.warn('The chat could not be read', err));
  }, [dispatch, convKey]);

  useEffect(() => {
    if (!span) {
      return undefined;
    }

    let live = true;
    const wanted = askFor(view, month, span);

    dispatch(chatPeriods(convKey, wanted.from, wanted.to, wanted.period))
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
  }, [dispatch, convKey, view, month, span]);

  const pick = (day: number) => {
    setGoing(true);
    dispatch(findDay(convKey, day, periodAfter(day, Period.Day)))
      .catch((err: unknown) => {
        console.warn('The chat could not be read', err);

        return null;
      })
      .then((id) => {
        setGoing(false);

        if (id !== null) {
          onPick(id);
        }
      });
  };

  return (
    <Dialog title={t('chat.goToDate')} busy={going} onClose={onClose}>
      <div className={styles.body}>
        <Calendar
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
      </div>
    </Dialog>
  );
};
