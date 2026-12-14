import { useRef, useState, type ChangeEvent } from 'react';
import { setPicture } from '../../../store/thunks/profile/setPicture.ts';
import { errorMessage } from '../../../store/thunks/app/errorMessage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import settingsStyles from '../SettingsDialog/SettingsDialog.module.css';
import styles from './PictureSection.module.css';
import { useT } from '../../../hooks/useT.ts';
import type { TextRef } from '../../../core/i18n/types.ts';

type Props = {
  // The picture is being made or sent (the profile's Save waits for it too).
  busy: boolean;
  onBusy: (busy: boolean) => void;
};

// Our picture, which our contacts see unless it is hidden (see HideSection): choose, change or remove it.
export const PictureSection = ({ busy, onBusy }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const picture = useAppSelector(state => state.profile.picture);
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<TextRef | null>(null);

  const change = async (file: Blob | null) => {
    onBusy(true);
    setError(null);

    try {
      await dispatch(setPicture(file));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      onBusy(false);
    }
  };

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    // The same file can be chosen again later.
    e.target.value = '';

    if (file) {
      void change(file);
    }
  };

  return (
    <section className={settingsStyles.section}>
      <h3>{t('picture.title')}</h3>
      <div className={styles.row}>
        <Avatar picture={picture} size={64} />
        <div className={settingsStyles.buttons}>
          <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={() => inputRef.current?.click()}>
            {t(picture ? 'picture.change' : 'picture.choose')}
          </Button>
          {picture && (
            <Button variant={ButtonVariant.Secondary} disabled={busy} onClick={() => void change(null)}>
              {t('picture.remove')}
            </Button>
          )}
        </div>
      </div>
      {error && <p className={settingsStyles.warn}>{t(error)}</p>}
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={pick} />
    </section>
  );
};
