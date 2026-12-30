import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { MessageKind } from '../../../core/chat/types.ts';
import { FIRST_DOWNLOAD_BYTES } from '../../../core/speech/config.ts';
import { useT } from '../../../hooks/useT.ts';
import type { NoteRef } from '../../../store/speech/types.ts';
import { showText } from '../../../store/thunks/speech/showText.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import styles from './DownloadQuestion.module.css';

type Props = {
  note: NoteRef;
  onClose: () => void;
};

// Asked once, when the first text of a voice message, or the first captions, are wanted: what writes them out is
// downloaded, from where, and what happens then. Nothing is before the user agrees.
export const DownloadQuestion = ({ note, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const recording = useAppSelector((state) => {
    const message = messageById(chatOf(state.chat, note.chat).messages, note.id);

    return message?.kind === MessageKind.File && message.note !== undefined;
  });

  return (
    <Dialog title={t(recording ? 'speech.show' : 'player.captions')} closeButton={false} onClose={onClose}>
      <p className={styles.text}>{t(recording ? 'speech.about' : 'speech.aboutCaptions')}</p>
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
