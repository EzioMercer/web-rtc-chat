import { ContrastChoice, ThemeChoice } from '../../../core/theme/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { chooseTheme } from '../../../store/thunks/theme/chooseTheme.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { THEME_KEYS } from './THEME_KEYS.ts';
import styles from './ThemeDialog.module.css';

type Props = {
  onBack: () => void;
  onClose: () => void;
};

const THEMES = [ThemeChoice.System, ThemeChoice.Light, ThemeChoice.Dark];

const CONTRASTS = [
  { value: ContrastChoice.System, title: 'theme.system' },
  { value: ContrastChoice.On, title: 'theme.contrastOn' },
  { value: ContrastChoice.Off, title: 'theme.contrastOff' },
] as const;

// Light or dark, and higher contrast in either: each as the device is set, or chosen. The window itself shows the
// change at once.
export const ThemeDialog = ({ onBack, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const { theme, contrast } = useAppSelector(state => state.theme);

  return (
    <Dialog title={t('theme.title')} onBack={onBack} onClose={onClose}>
      <fieldset className={styles.choices}>
        <legend>{t('theme.colours')}</legend>
        {THEMES.map(value => (
          <label key={value} className={styles.choice}>
            <input
              type="radio"
              name="theme"
              checked={value === theme}
              onChange={() => dispatch(chooseTheme({ theme: value }))}
            />
            {t(THEME_KEYS[value])}
          </label>
        ))}
      </fieldset>
      <fieldset className={styles.choices} aria-describedby="contrast-text">
        <legend>{t('theme.contrast')}</legend>
        {CONTRASTS.map(({ value, title }) => (
          <label key={value} className={styles.choice}>
            <input
              type="radio"
              name="contrast"
              checked={value === contrast}
              onChange={() => dispatch(chooseTheme({ contrast: value }))}
            />
            {t(title)}
          </label>
        ))}
        <p id="contrast-text" className={styles.note}>{t('theme.contrastText')}</p>
      </fieldset>
      <p className={styles.note}>{t('theme.systemText')}</p>
    </Dialog>
  );
};
