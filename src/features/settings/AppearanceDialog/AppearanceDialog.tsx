import { AnimationsChoice, ContrastChoice, ThemeChoice } from '../../../core/theme/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { chooseTheme } from '../../../store/thunks/theme/chooseTheme.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import styles from './AppearanceDialog.module.css';
import { Choices } from './Choices.tsx';
import { ColorChoice } from './ColorChoice.tsx';
import { THEME_KEYS } from './THEME_KEYS.ts';

type Props = {
  onBack: () => void;
  onClose: () => void;
};

const THEMES = [ThemeChoice.System, ThemeChoice.Light, ThemeChoice.Dark];

const CONTRASTS = [
  { value: ContrastChoice.System, title: 'appearance.system' },
  { value: ContrastChoice.On, title: 'appearance.on' },
  { value: ContrastChoice.Off, title: 'appearance.off' },
] as const;

const ANIMATIONS = [
  { value: AnimationsChoice.System, title: 'appearance.system' },
  { value: AnimationsChoice.On, title: 'appearance.on' },
  { value: AnimationsChoice.Off, title: 'appearance.off' },
] as const;

// Light or dark, the app's colour, higher contrast in either, and whether things move: each as the device is set (the
// colour: the app's own), or chosen. The window itself shows the change at once.
export const AppearanceDialog = ({ onBack, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const { theme, contrast, animations } = useAppSelector(state => state.theme);

  return (
    <Dialog title={t('appearance.title')} ownColors onBack={onBack} onClose={onClose}>
      <p className={styles.note}>{t('appearance.systemText')}</p>
      <Choices
        title={t('appearance.theme')}
        choices={THEMES.map(value => ({ value, title: t(THEME_KEYS[value]) }))}
        chosen={theme}
        onChoose={value => dispatch(chooseTheme({ theme: value }))}
      />
      <ColorChoice />
      <Choices
        title={t('appearance.contrast')}
        choices={CONTRASTS.map(({ value, title }) => ({ value, title: t(title) }))}
        chosen={contrast}
        note={t('appearance.contrastText')}
        onChoose={value => dispatch(chooseTheme({ contrast: value }))}
      />
      <Choices
        title={t('appearance.animations')}
        choices={ANIMATIONS.map(({ value, title }) => ({ value, title: t(title) }))}
        chosen={animations}
        note={t('appearance.animationsText')}
        onChoose={value => dispatch(chooseTheme({ animations: value }))}
      />
    </Dialog>
  );
};
