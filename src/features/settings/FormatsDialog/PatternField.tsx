import { type PointerEvent, useLayoutEffect, useRef, useState } from 'react';
import { checkPattern } from '../../../core/format/checkPattern.ts';
import { MAX_DATE_PATTERN, MAX_TIME_PATTERN, PATTERN_SEPARATORS } from '../../../core/format/config.ts';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import styles from './FormatsDialog.module.css';
import { now } from '../../../core/time/now.ts';

type Props = {
  isTime: boolean;
  // The saved pattern.
  pattern: string;
  // A pattern that can be used: saved at once.
  onSave: (pattern: string) => void;
};

// For the examples: 9 February 2026, a Monday, 13:05, so one digit and two (9 / 09, 1 / 01) show apart.
const EXAMPLE = new Date(2026, 1, 9, 13, 5).getTime();

const TIME_LETTERS = ['H', 'HH', 'h', 'hh', 'mm', 'a'];
const DATE_LETTERS = ['D', 'DD', 'M', 'MM', 'MMM', 'MMMM', 'YY', 'YYYY', 'EEE', 'EEEE'];
const TIME_SEPARATORS = [':', '.', ' '];

// Keeps the focus where it is: with the phone's keyboard open it stays open, and the piece goes where the cursor is.
const keepFocus = (event: PointerEvent) => event.preventDefault();

// A custom date or time pattern, like Windows' own. Typed, or put together by tapping its pieces (comfortable on a
// phone, where these letters and signs are hard to reach); each piece shows what it writes, in the app's language and
// digits. Saved as soon as it can be used.
export const PatternField = ({ isTime, pattern, onSave }: Props) => {
  const t = useT();
  const format = useFormat();
  const [text, setText] = useState(pattern);
  const [moment] = useState(now);
  const input = useRef<HTMLInputElement>(null);
  // Where the next piece goes while the field isn't focused (it remembers its cursor, but React moves that to the
  // end when it sets the value), and where to put the cursor after one is put in while it is.
  const cursor = useRef<number | null>(null);
  const error = checkPattern(text, isTime);
  const max = isTime ? MAX_TIME_PATTERN : MAX_DATE_PATTERN;

  useLayoutEffect(() => {
    const field = input.current;

    if (field && cursor.current !== null && document.activeElement === field) {
      field.setSelectionRange(cursor.current, cursor.current);
    }
  }, [text]);

  const change = (value: string) => {
    setText(value);

    if (!checkPattern(value, isTime)) {
      onSave(value);
    }
  };

  const insert = (piece: string) => {
    const field = input.current;
    const focused = field !== null && document.activeElement === field;
    const start = focused ? field.selectionStart ?? text.length : Math.min(cursor.current ?? text.length, text.length);
    const end = focused ? field.selectionEnd ?? start : start;
    const value = text.slice(0, start) + piece + text.slice(end);

    if (value.length <= max) {
      cursor.current = start + piece.length;
      change(value);
    }
  };

  const separators = isTime ? TIME_SEPARATORS : [...PATTERN_SEPARATORS];

  return (
    <div
      className={styles.pattern}
      onBlur={(event) => {
        if (event.target === input.current) {
          cursor.current = input.current.selectionStart;
        }
      }}
    >
      <TextField
        ref={input}
        label={t('formats.pattern')}
        value={text}
        maxLength={max}
        code
        onChange={(value) => {
          cursor.current = null;
          change(value);
        }}
        hint={error
          ? <span className={styles.error}>{t(error)}</span>
          : t('formats.shows', { sample: format.pattern(moment, text) })}
      />
      <div className={styles.pieces}>
        {(isTime ? TIME_LETTERS : DATE_LETTERS).map(letters => (
          <button
            key={letters}
            type="button"
            className={styles.piece}
            onPointerDown={keepFocus}
            onClick={() => insert(letters)}
          >
            <span className={styles.letters} dir="ltr">{letters}</span>
            {' '}
            <span className={styles.sample}>{format.pattern(EXAMPLE, letters)}</span>
          </button>
        ))}
      </div>
      <div className={styles.separators}>
        {separators.map(separator => (
          <button
            key={separator}
            type="button"
            className={styles.separator}
            aria-label={separator === ' ' ? t('formats.space') : undefined}
            onPointerDown={keepFocus}
            onClick={() => insert(separator)}
          >
            {separator === ' ' ? '␣' : separator}
          </button>
        ))}
      </div>
      <p className={styles.note}>{t('formats.lettersNote')}</p>
    </div>
  );
};
