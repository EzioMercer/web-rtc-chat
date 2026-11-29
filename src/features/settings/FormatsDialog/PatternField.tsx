import { useState } from 'react';
import { checkPattern } from '../../../core/format/checkPattern.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import styles from './FormatsDialog.module.css';

type Props = {
  isTime: boolean;
  // The saved pattern.
  pattern: string;
  // A pattern that can be used: saved at once.
  onSave: (pattern: string) => void;
};

// For the help's examples: 9 February 2026, a Monday, 13:05, so one digit and two (9 / 09, 1 / 01) show apart.
const EXAMPLE = new Date(2026, 1, 9, 13, 5).getTime();

const TIME_LETTERS = ['H', 'HH', 'h', 'hh', 'mm', 'a'];
const DATE_LETTERS = ['D', 'DD', 'M', 'MM', 'MMM', 'MMMM', 'YY', 'YYYY', 'EEE', 'EEEE'];

// A custom date or time pattern, typed like Windows' own: saved as soon as it can be used, with what it writes now
// and, under it, what each letter writes (in the app's language and digits).
export const PatternField = ({ isTime, pattern, onSave }: Props) => {
  const t = useT();
  const format = useFormat();
  const [text, setText] = useState(pattern);
  const [now] = useState(Date.now);
  const error = checkPattern(text, isTime);

  return (
    <div className={styles.pattern}>
      <TextField
        label={t('formats.pattern')}
        value={text}
        onChange={(value) => {
          setText(value);

          if (!checkPattern(value, isTime)) {
            onSave(value);
          }
        }}
        hint={error
          ? <span className={styles.error}>{t(error)}</span>
          : t('formats.shows', { sample: format.pattern(now, text) })}
      />
      <dl className={styles.letters}>
        {(isTime ? TIME_LETTERS : DATE_LETTERS).map(letters => (
          <div key={letters}>
            <dt dir="ltr">{letters}</dt>
            <dd>{format.pattern(EXAMPLE, letters)}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.note}>{t('formats.lettersNote')}</p>
    </div>
  );
};
