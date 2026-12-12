import { useId, useState } from 'react';
import { NATIVE_DIGITS } from '../../../core/format/config.ts';
import { makeFormat } from '../../../core/format/makeFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { formatsChosen } from '../../../store/settings/settingsSlice.ts';
import { DateFormat, Digits, type Formats, TimeFormat, WeekStart } from '../../../core/settings/types.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { Select } from '../../../ui/Select/Select.tsx';
import { FormatChoices } from './FormatChoices.tsx';
import styles from './FormatsDialog.module.css';
import { PatternField } from './PatternField.tsx';
import { SAMPLE_HOUR, SAMPLE_MINUTE } from '../config.ts';
import { now } from '../../../core/time/now.ts';

type Props = {
  onBack: () => void;
  onClose: () => void;
};

const TIMES = [TimeFormat.Auto, TimeFormat.H24, TimeFormat.H12, TimeFormat.H12Padded, TimeFormat.Custom];
const DATES = [
  DateFormat.Auto,
  DateFormat.DayMonthYear,
  DateFormat.MonthDayYear,
  DateFormat.YearMonthDay,
  DateFormat.Custom,
];
const DIGITS = [Digits.Auto, Digits.Latin, Digits.Native];
// Automatic, then every day from Monday.
const WEEK_STARTS = [
  WeekStart.Auto,
  WeekStart.Monday,
  WeekStart.Tuesday,
  WeekStart.Wednesday,
  WeekStart.Thursday,
  WeekStart.Friday,
  WeekStart.Saturday,
  WeekStart.Sunday,
];

// How this device writes times, dates and (for languages with digits of their own) numbers, and where its weeks
// start. Each choice is shown by what it writes today; Custom opens a pattern field. Words (month and weekday names)
// are always in the app's language.
export const FormatsDialog = ({ onBack, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const language = useAppSelector(state => state.app.language);
  const formats = useAppSelector(state => state.settings.formats);
  // The samples' moment: today, when the window opened, at a time every time choice writes differently.
  const weekId = useId();
  const [moment] = useState(() => new Date(now()).setHours(SAMPLE_HOUR, SAMPLE_MINUTE, 0, 0));

  const as = (change: Partial<Formats>) => makeFormat(language, { ...formats, ...change });

  const choose = (change: Partial<Formats>) => dispatch(formatsChosen(change));

  const named = (sample: string, auto: boolean) => (auto ? t('formats.auto', { sample }) : sample);

  return (
    <Dialog title={t('formats.title')} onBack={onBack} onClose={onClose}>
      <FormatChoices
        title={t('formats.time')}
        value={formats.time}
        onChange={time => choose({ time })}
        choices={TIMES.map(time => ({
          value: time,
          label: time === TimeFormat.Custom
            ? t('formats.custom')
            : named(as({ time }).time(moment), time === TimeFormat.Auto),
        }))}
      />
      {formats.time === TimeFormat.Custom && (
        <PatternField isTime pattern={formats.timePattern} onSave={timePattern => choose({ timePattern })} />
      )}

      <FormatChoices
        title={t('formats.date')}
        value={formats.date}
        onChange={date => choose({ date })}
        choices={DATES.map(date => ({
          value: date,
          label: date === DateFormat.Custom
            ? t('formats.custom')
            : named(as({ date }).date(moment, true), date === DateFormat.Auto),
        }))}
      />
      {formats.date === DateFormat.Custom && (
        <PatternField isTime={false} pattern={formats.datePattern} onSave={datePattern => choose({ datePattern })} />
      )}
      <p className={styles.note}>{t('formats.thisYear')}</p>

      {NATIVE_DIGITS[language] && (
        <FormatChoices
          title={t('formats.digits')}
          value={formats.digits}
          onChange={digits => choose({ digits })}
          choices={DIGITS.map((digits) => {
            const sample = Array.from({ length: 10 }, (_, digit) => as({ digits }).number(digit)).join('');

            return { value: digits, label: named(sample, digits === Digits.Auto) };
          })}
        />
      )}

      {/* Eight choices: a list, not a column of buttons. */}
      <div className={styles.choices}>
        <label className={styles.heading} htmlFor={weekId}>{t('formats.weekStart')}</label>
        <Select
          id={weekId}
          label={t('formats.weekStart')}
          value={String(formats.weekStart)}
          onChange={value => choose({ weekStart: Number(value) as WeekStart })}
          options={WEEK_STARTS.map((weekStart) => {
            const format = as({ weekStart });

            return {
              value: String(weekStart),
              label: named(format.weekday(format.firstWeekday, true), weekStart === WeekStart.Auto),
            };
          })}
        />
      </div>
    </Dialog>
  );
};
