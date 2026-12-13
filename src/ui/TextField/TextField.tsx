import { type ReactNode, type Ref, useId } from 'react';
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
  hint?: ReactNode;
  action?: ReactNode;
  ref?: Ref<HTMLInputElement>;
  maxLength?: number;
  // Typed letter by letter, like a code or a pattern: left to right, and the phone adds no capitals or corrections.
  code?: boolean;
  // The word on a phone keyboard's Enter key.
  enterKey?: EnterKey;
};

export const TextField = ({
  label,
  value,
  onChange,
  type = TextFieldType.Text,
  placeholder,
  autoFocus,
  hint,
  action,
  ref,
  maxLength,
  code,
  enterKey,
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
          autoComplete="off"
          spellCheck={false}
          maxLength={maxLength}
          enterKeyHint={enterKey}
          autoCapitalize={code ? 'off' : undefined}
          autoCorrect={code ? 'off' : undefined}
          dir={code ? 'ltr' : 'auto'}
          onChange={e => onChange(e.target.value)}
        />
        {action}
      </div>
      {hint && <div className={styles.hint}>{hint}</div>}
    </div>
  );
};
