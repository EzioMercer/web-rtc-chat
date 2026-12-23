import { useId } from 'react';
import { Select } from '../../../ui/Select/Select.tsx';
import styles from './BirthdayField.module.css';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { capitalize } from '../../../utils/capitalize.ts';
import { FieldNote } from '../FieldNote/FieldNote.tsx';

type Props = {
  // As typed or chosen, '' for none: the day ("1" to "31"), the month ("1" to "12") and the year.
  day: string;
  month: string;
  year: string;
  onDay: (day: string) => void;
  onMonth: (month: string) => void;
  onYear: (year: string) => void;
  // What is still missing, or why it can't be saved (see FieldNote).
  missing?: string;
  error?: string;
};

// Only digits are kept from what is typed or pasted, at most `count` of them.
const digitsOf = (text: string, count: number) => text.replace(/\D/g, '').slice(0, count);

// Our birthday, as birthdays are asked for in government forms (GOV.UK, USWDS): the day and year typed (a number
// keyboard on phones), the month chosen by name so day and month can't be mixed up, each with its own label. The year
// is optional: some would rather not say it.
export const BirthdayField = ({ day, month, year, onDay, onMonth, onYear, missing, error }: Props) => {
  const id = useId();
  const t = useT();
  const format = useFormat();
  // The months' names in the language shown, always of the Gregorian calendar (birthdays are saved in it).
  const months = Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: capitalize(format.month(i), format.language),
  }));

  return (
    <div className={styles.field} role="group" aria-labelledby={`${id}-birthday`}>
      <span id={`${id}-birthday`} className={styles.label}>{t('birthday.label')}</span>
      <div className={styles.row}>
        <div className={styles.part}>
          <label className={styles.small} htmlFor={`${id}-day`}>{t('birthday.day')}</label>
          <input
            id={`${id}-day`}
            className={styles.day}
            type="text"
            inputMode="numeric"
            autoComplete="bday-day"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-note`}
            value={day}
            onChange={e => onDay(digitsOf(e.target.value, 2))}
          />
        </div>
        <div className={styles.part}>
          <span className={styles.small} aria-hidden="true">{t('birthday.month')}</span>
          <Select
            label={t('birthday.month')}
            placeholder={t('birthday.choose')}
            value={month}
            options={months}
            onChange={onMonth}
          />
        </div>
        <div className={styles.year}>
          <label className={styles.small} htmlFor={`${id}-year`}>{t('birthday.year')}</label>
          <input
            id={`${id}-year`}
            className={styles.input}
            type="text"
            inputMode="numeric"
            autoComplete="bday-year"
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-note`}
            placeholder={t('birthday.optional')}
            value={year}
            onChange={e => onYear(digitsOf(e.target.value, 4))}
          />
        </div>
      </div>
      <FieldNote id={`${id}-note`} missing={missing} error={error} />
    </div>
  );
};
