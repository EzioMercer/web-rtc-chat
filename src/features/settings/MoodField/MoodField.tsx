import { useId, useState } from 'react';
import { useT } from '../../../hooks/useT.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { EmojiPicker } from '../../../ui/EmojiPicker/EmojiPicker.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import styles from './MoodField.module.css';

type Props = {
  // One emoji, or '' for none.
  mood: string;
  onChange: (mood: string) => void;
};

// Our mood: a square showing it, as tall as the name fields beside it. A tap opens the emoji grid to choose another
// one, or to remove it.
export const MoodField = ({ mood, onChange }: Props) => {
  const t = useT();
  const labelId = useId();
  const [choosing, setChoosing] = useState(false);

  const choose = (value: string) => {
    onChange(value);
    setChoosing(false);
  };

  return (
    <div className={styles.field}>
      <span id={labelId} className={styles.label}>{t('info.mood')}</span>
      <button
        type="button"
        className={styles.box}
        aria-labelledby={labelId}
        aria-haspopup="dialog"
        title={t('info.chooseMood')}
        onClick={() => setChoosing(true)}
      >
        {mood || <Icon name="smile" size={20} />}
      </button>
      {choosing && (
        <Dialog title={t('info.chooseMood')} onClose={() => setChoosing(false)}>
          <EmojiPicker onPick={choose} />
          {mood && (
            <div className={styles.remove}>
              <Button variant={ButtonVariant.Secondary} onClick={() => choose('')}>{t('info.removeMood')}</Button>
            </div>
          )}
        </Dialog>
      )}
    </div>
  );
};
