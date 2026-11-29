import { useId } from 'react';
import styles from './FormatsDialog.module.css';

type Choice<T extends number> = {
  value: T;
  label: string;
};

type Props<T extends number> = {
  title: string;
  choices: Choice<T>[];
  value: T;
  onChange: (value: T) => void;
};

// One format's choices as a list of radio buttons, each named by how it writes (a sample).
export const FormatChoices = <T extends number>({ title, choices, value, onChange }: Props<T>) => {
  const name = useId();

  return (
    <fieldset className={styles.choices}>
      <legend>{title}</legend>
      {choices.map(choice => (
        <label key={choice.value} className={styles.choice}>
          <input
            type="radio"
            name={name}
            checked={choice.value === value}
            onChange={() => onChange(choice.value)}
          />
          <span dir="auto">{choice.label}</span>
        </label>
      ))}
    </fieldset>
  );
};
