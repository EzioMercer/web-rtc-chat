import { type ReactNode, type Ref, useId } from 'react';
import { ErrorText } from '../ErrorText/ErrorText.tsx';
import { AutoComplete } from './AutoComplete.ts';
import type { EnterKey } from './EnterKey.ts';
import styles from './TextField.module.css';
import { TextFieldType } from './TextFieldType.ts';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: TextFieldType;
  placeholder?: string;
  autoFocus?: boolean;
  // Under the field: what it is for, or what is odd about what is typed. A screen reader reads it with the field, and
  // again when it changes.
  hint?: ReactNode;
  // Why what was typed can't be used (after a try): read out at once.
  error?: ReactNode;
  action?: ReactNode;
  ref?: Ref<HTMLInputElement>;
  maxLength?: number;
  // Typed letter by letter, like a code or a pattern: left to right, and the phone adds no capitals or corrections.
  code?: boolean;
  // The word on a phone keyboard's Enter key.
  enterKey?: EnterKey;
  autoComplete?: AutoComplete;
};

export const TextField = ({
  label,
  value,
  onChange,
  type = TextFieldType.Text,
  placeholder,
  autoFocus,
  hint,
  error,
  action,
  ref,
  maxLength,
  code,
  enterKey,
  autoComplete = AutoComplete.Off,
}: Props) => {
  const id = useId();

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      <div className={styles.row}>
        <input
          ref={ref}
          id={id}
          className={styles.input}
          type={type}
          value={value}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          spellCheck={false}
          maxLength={maxLength}
          enterKeyHint={enterKey}
          autoCapitalize={code ? 'off' : undefined}
          autoCorrect={code ? 'off' : undefined}
          dir={code ? 'ltr' : 'auto'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-error ${id}-hint` : undefined}
          onChange={e => onChange(e.target.value)}
        />
        {action}
      </div>
      {error && <ErrorText id={`${id}-error`}>{error}</ErrorText>}
      {/* Always there, also empty: a screen reader reads what changes only in a place it knows. */}
      <div id={`${id}-hint`} className={styles.hint} aria-live="polite">{hint}</div>
    </div>
  );
};
