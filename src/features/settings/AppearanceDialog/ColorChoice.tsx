import { useEffect, useId, useState } from 'react';
import { OWN_COLOR } from '../../../core/theme/config.ts';
import { useT } from '../../../hooks/useT.ts';
import { chooseColor } from '../../../store/thunks/theme/chooseColor.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { cx } from '../../../utils/cx.ts';
import styles from './AppearanceDialog.module.css';
import { ColorFile } from './ColorFile.tsx';
import { RECOLOR_WAIT_MS } from './config.ts';
import { READY_COLORS } from './READY_COLORS.ts';

// The app's colour, which all the others are made from: one of the ready ones, or any, from the browser's own colour
// picker. Or every colour as a file says.
export const ColorChoice = () => {
  const t = useT();
  const dispatch = useAppDispatch();
  const id = useId();
  // Null: the colours are from a file.
  const saved = useAppSelector(({ theme }) => (theme.colors ? theme.colors.main : OWN_COLOR));
  // The one being picked: shown in its circle at once, in the app when the finger rests.
  const [picking, setPicking] = useState<string | null>(null);
  const chosen = picking ?? saved;
  const other = chosen !== null && !READY_COLORS.some(({ color }) => color === chosen);

  useEffect(() => {
    if (!picking) {
      return undefined;
    }

    const rested = setTimeout(() => {
      dispatch(chooseColor(picking));
      setPicking(null);
    }, RECOLOR_WAIT_MS);

    return () => clearTimeout(rested);
  }, [dispatch, picking]);

  return (
    <fieldset className={styles.choices} aria-describedby={id}>
      <legend>{t('appearance.color.title')}</legend>
      <div className={styles.colors}>
        {READY_COLORS.map(({ color, name }) => (
          <label key={color} className={styles.color} title={t(name)}>
            <input
              type="radio"
              className={styles.pick}
              name={id}
              checked={color === chosen}
              onChange={() => dispatch(chooseColor(color))}
            />
            <span className={cx(styles.dot, color === chosen && styles.chosen)} style={{ background: color }} />
            <Hidden>{t(name)}</Hidden>
          </label>
        ))}
      </div>
      <label className={styles.any}>
        <input
          type="color"
          className={styles.pick}
          value={chosen ?? OWN_COLOR}
          onChange={event => setPicking(event.target.value)}
        />
        <span
          className={cx(styles.dot, other && styles.chosen)}
          style={{ background: other ? chosen : undefined }}
        />
        {t('appearance.color.any')}
      </label>
      <p id={id} className={styles.note}>{t('appearance.color.text')}</p>
      <ColorFile />
    </fieldset>
  );
};
