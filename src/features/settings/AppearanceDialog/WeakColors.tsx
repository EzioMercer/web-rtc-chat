import type { WeakPair } from '../../../core/theme/colors/types.ts';
import { Look } from '../../../core/theme/types.ts';
import { useT } from '../../../hooks/useT.ts';
import styles from './AppearanceDialog.module.css';
import { LOOK_KEYS } from './LOOK_KEYS.ts';

type Props = { pairs: WeakPair[] };

// The contrast is rounded down, so it never says what is needed when it is just under it. Its two numbers stay on one
// line.
const rowOf = ({ front, back, ratio, least }: WeakPair) => (
  `--${front} / --${back}: ${Math.floor(ratio * 10) / 10}\u00a0<\u00a0${least}`);

// What is hard to see with the colours of a file: each colour with what it lies on, their contrast and the least it
// should be, by theme.
export const WeakColors = ({ pairs }: Props) => {
  const t = useT();

  const themes = Object.values(Look)
    .map(look => ({ look, rows: pairs.filter(pair => pair.look === look).map(rowOf) }))
    .filter(({ rows }) => rows.length > 0);

  return (
    <details className={styles.weak}>
      <summary>{t('appearance.file.which', { number: pairs.length })}</summary>
      {themes.map(({ look, rows }) => (
        <section key={look}>
          <h3>{LOOK_KEYS[look].map(key => t(key)).join(' · ')}</h3>
          <ul dir="ltr">
            {rows.map(row => <li key={row}>{row}</li>)}
          </ul>
        </section>
      ))}
    </details>
  );
};
