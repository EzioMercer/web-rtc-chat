import { useId } from 'react';
import styles from './AppearanceDialog.module.css';

type Props<Value extends number> = {
  title: string;
  choices: { value: Value; title: string }[];
  chosen: Value;
  // What it changes, under the choices.
  note?: string;
  onChoose: (value: Value) => void;
};

// One question of the window: its name and a round button for each answer.
export const Choices = <Value extends number>({ title, choices, chosen, note, onChoose }: Props<Value>) => {
  const id = useId();

  return (
    <fieldset className={styles.choices} aria-describedby={note && id}>
      <legend>{title}</legend>
      {choices.map(choice => (
        <label key={choice.value} className={styles.choice}>
          <input
            type="radio"
            name={id}
            checked={choice.value === chosen}
            onChange={() => onChoose(choice.value)}
          />
          {choice.title}
        </label>
      ))}
      {note && <p id={id} className={styles.note}>{note}</p>}
    </fieldset>
  );
};
