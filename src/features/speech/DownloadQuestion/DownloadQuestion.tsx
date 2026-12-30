import { FIRST_DOWNLOAD_BYTES } from '../../../core/speech/config.ts';
import { useT } from '../../../hooks/useT.ts';
import type { NoteRef } from '../../../store/speech/types.ts';
import { showText } from '../../../store/thunks/speech/showText.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import styles from './DownloadQuestion.module.css';

type Props = {
  note: NoteRef;
  onClose: () => void;
};

// Asked once, when the first text of a voice message is wanted: what writes it out is downloaded, from where, and what
// happens then. Nothing is before the user agrees.
export const DownloadQuestion = ({ note, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();

  return (
    <Dialog title={t('speech.show')} closeButton={false} onClose={onClose}>
      <p className={styles.text}>{t('speech.about')}</p>
      <p className={styles.text}>{t('speech.firstDownload', { size: { bytes: FIRST_DOWNLOAD_BYTES } })}</p>
      <p className={styles.note}>{t('speech.privacy')}</p>
      <p className={styles.note}>{t('speech.thenAll')}</p>
      <div className={styles.buttons}>
        <Button variant={ButtonVariant.Secondary} onClick={onClose}>{t('common.cancel')}</Button>
        <Button
          onClick={() => {
            onClose();
            void dispatch(showText(note, { download: true }));
          }}
        >
          {t('menu.download')}
        </Button>
      </div>
    </Dialog>
  );
};
