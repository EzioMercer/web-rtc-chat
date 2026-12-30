import { chatOf } from '../../../core/chat/chatOf.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { spokenOf } from '../../../core/chat/spokenOf.ts';
import { useT } from '../../../hooks/useT.ts';
import type { NoteRef } from '../../../store/speech/types.ts';
import { noteKey } from '../../../store/thunks/speech/noteKey.ts';
import { showText } from '../../../store/thunks/speech/showText.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { LanguageList } from '../LanguageList/LanguageList.tsx';
import styles from './LanguagePicker.module.css';

type Props = {
  note: NoteRef;
  onClose: () => void;
};

// The language of one message, when the one heard isn't it: its text is written again in the one chosen, downloaded
// first if it isn't here (its size stands beside it).
export const LanguagePicker = ({ note, onClose }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  // A video played in its tab may be of a chat that isn't loaded any more.
  const current = useAppSelector((state) => {
    const message = messageById(chatOf(state.chat, note.chat).messages, note.id);

    return ((message && spokenOf(message)) ?? state.speech.captions[noteKey(note)]?.speech)?.language;
  });

  return (
    <Dialog title={t('speech.chooseLanguage')} onClose={onClose}>
      <p className={styles.note}>{t('speech.chooseText')}</p>
      <LanguageList
        current={current}
        onChoose={({ code }) => {
          onClose();
          void dispatch(showText(note, { language: code, download: true }));
        }}
      />
    </Dialog>
  );
};
