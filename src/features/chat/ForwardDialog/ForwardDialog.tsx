import { useState } from 'react';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { marksForwarded } from '../../../core/chat/marksForwarded.ts';
import type { Message } from '../../../core/chat/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { forwardMessages } from '../../../store/thunks/chat/forwardMessages.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { ContactTicks } from '../../contacts/ContactTicks/ContactTicks.tsx';
import { MessageBox } from '../MessageBox/MessageBox.tsx';
import styles from './ForwardDialog.module.css';

type Props = {
  // The chat the messages are in.
  convKey: string;
  // One message, or several selected (see PickBar).
  messages: Message[];
  onClose: () => void;
  // After they went, as well as onClose.
  onSent?: () => void;
};

// Where to forward messages: Notes first (not from Notes itself), then contacts from A to Z (blocked ones left out),
// ticked, with a search, a note sent after them, and whether they show as forwarded (offered when one would: theirs, or
// forwarded already). Sent to one chat, it opens; to several, this one stays.
export const ForwardDialog = ({ convKey, messages, onClose, onSent }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const list = useAppSelector(state => state.contacts.list);
  const [chosen, setChosen] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [mark, setMark] = useState(true);
  const open = list.filter(contact => !contact.blocked);

  // Somewhere they can go.
  const some = open.length > 0 || convKey !== NOTES_KEY;

  const send = () => {
    if (!chosen.length) {
      return;
    }

    void dispatch(forwardMessages(convKey, messages.map(message => message.id), chosen, { mark, note }));
    onClose();
    onSent?.();

    if (chosen.length === 1 && chosen[0] !== convKey) {
      dispatch(selectConversation(chosen[0]));
    }
  };

  return (
    <Dialog title={t('forward.title')} onClose={onClose}>
      {!some && <p className={styles.none}>{t('forward.noContacts')}</p>}
      {some && (
        <>
          <ContactTicks contacts={open} notes={convKey !== NOTES_KEY} chosen={chosen} onChange={setChosen} />
          <div className={styles.note}>
            <MessageBox
              value={note}
              placeholder={t('forward.note')}
              label={t('forward.note')}
              onChange={setNote}
              onSend={send}
            />
          </div>
          {messages.some(marksForwarded) && (
            <Checkbox checked={mark} onChange={setMark}>{t('forward.mark')}</Checkbox>
          )}
          <Button wide disabled={!chosen.length} onClick={send}>{t('composer.send')}</Button>
        </>
      )}
    </Dialog>
  );
};
