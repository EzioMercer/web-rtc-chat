import { useRef, useState, type ChangeEvent } from 'react';
import type { TextRef } from '../../../core/i18n/types.ts';
import type { WeakPair } from '../../../core/theme/colors/types.ts';
import type { ThemeColors } from '../../../core/theme/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { errorMessage } from '../../../store/thunks/app/errorMessage.ts';
import { openColors } from '../../../store/thunks/theme/openColors.ts';
import { saveColors } from '../../../store/thunks/theme/saveColors.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { ErrorText } from '../../../ui/ErrorText/ErrorText.tsx';
import { Status } from '../../../ui/Status/Status.tsx';
import styles from './AppearanceDialog.module.css';
import { MOST_NAMES } from './config.ts';
import { WeakColors } from './WeakColors.tsx';

type Opened = {
  // The app's colours after it: once others are chosen, what is said about the file goes.
  colors: ThemeColors | null;
  error?: TextRef;
  skipped?: string[];
  weak?: WeakPair[];
};

// Names of CSS in a sentence: kept left to right as one piece in it (Unicode's isolate), or an Arabic one would move
// their dashes.
const listed = (names: string[]) => (
  `\u2066${names.slice(0, MOST_NAMES).join(', ')}${names.length > MOST_NAMES ? ', …' : ''}\u2069`);

// For those who want more than one colour of their own: every colour of the app saved to a file, and one opened again.
export const ColorFile = () => {
  const t = useT();
  const dispatch = useAppDispatch();
  const colors = useAppSelector(state => state.theme.colors);
  const inputRef = useRef<HTMLInputElement>(null);
  const [last, setLast] = useState<Opened | null>(null);
  const opened = last?.colors === colors ? last : null;
  const same = opened !== null && !opened.error && colors === null && !opened.skipped?.length;
  const state = colors?.main === null ? 'appearance.file.used' : same && 'appearance.file.same';

  const open = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    e.target.value = '';

    if (!file) {
      return;
    }

    try {
      setLast(await dispatch(openColors(file)));
    } catch (err) {
      setLast({ colors, error: errorMessage(err, 'appearance.file.none') });
    }
  };

  return (
    <div className={styles.file}>
      <p className={styles.note}>{t('appearance.file.text')}</p>
      <div className={styles.fileButtons}>
        <Button variant={ButtonVariant.Secondary} onClick={() => dispatch(saveColors())}>
          {t('appearance.file.save')}
        </Button>
        <input ref={inputRef} type="file" accept=".css,.txt,text/css,text/plain" hidden onChange={e => void open(e)} />
        <Button variant={ButtonVariant.Secondary} onClick={() => inputRef.current?.click()}>
          {t('appearance.file.open')}
        </Button>
      </div>
      <Status className={styles.note}>
        {state && t(state)}
      </Status>
      {opened?.error && <ErrorText>{t(opened.error)}</ErrorText>}
      <Status className={styles.note}>
        {opened?.skipped?.length ? t('appearance.file.skipped', { names: listed(opened.skipped) }) : null}
      </Status>
      <Status className={styles.note}>{opened?.weak?.length ? t('appearance.file.weak') : null}</Status>
      {opened?.weak?.length ? <WeakColors pairs={opened.weak} /> : null}
    </div>
  );
};
