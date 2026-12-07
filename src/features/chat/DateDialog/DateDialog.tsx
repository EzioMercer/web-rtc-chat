import { useEffect, useState } from 'react';
import { useT } from '../../../hooks/useT.ts';
import { chatDays } from '../../../store/thunks/pages/chatDays.ts';
import { chatSpan } from '../../../store/thunks/pages/chatSpan.ts';
import { findDay } from '../../../store/thunks/pages/findDay.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Calendar, type CalendarMonth } from '../../../ui/Calendar/Calendar.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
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

const order = ({ year, month }: CalendarMonth) => year * 12 + month;

// The start of the day after `day` (noon first: a day with a clock change is an hour shorter or longer).
const nextDay = (day: number) => startOfDay(new Date(day).setHours(36));

// Going to a date in a chat: a calendar where only the days with messages can be chosen, between its first and last
// months. The days come from the saved data where not all of the chat is loaded, a month at a time.
export const DateDialog = ({ convKey, at, onClose, onPick }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [month, setMonth] = useState(() => monthOf(at));
  const [span, setSpan] = useState<{ first: number; last: number } | null>(null);
  // The days found, with the month they are for (another one's are none of this one's).
  const [found, setFound] = useState<{ month: CalendarMonth; days: Set<number> } | null>(null);
  const days = found?.month === month ? found.days : null;
  const [going, setGoing] = useState(false);

  useEffect(() => {
    dispatch(chatSpan(convKey))
      .then(setSpan)
      .catch((err: unknown) => console.warn('The chat could not be read', err));
  }, [dispatch, convKey]);

  useEffect(() => {
    let live = true;
    const from = new Date(month.year, month.month, 1).getTime();
    const to = new Date(month.year, month.month + 1, 1).getTime();

    dispatch(chatDays(convKey, from, to))
      .catch((err: unknown) => {
        console.warn('The chat could not be read', err);

        return new Set<number>();
      })
      .then((read) => {
        if (live) {
          setFound({ month, days: read });
        }
      });

    return () => {
      live = false;
    };
  }, [dispatch, convKey, month]);

  const pick = (day: number) => {
    setGoing(true);
    dispatch(findDay(convKey, day, nextDay(day)))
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
          month={month}
          onMonth={setMonth}
          canPrevious={span !== null && order(monthOf(span.first)) < order(month)}
          canNext={span !== null && order(monthOf(span.last)) > order(month)}
          days={going ? null : days}
          selected={startOfDay(at)}
          onPick={pick}
        />
      </div>
    </Dialog>
  );
};
