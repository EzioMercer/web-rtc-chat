import { useState } from 'react';
import { marksForwarded } from '../../../core/chat/marksForwarded.ts';
import type { Message } from '../../../core/chat/types.ts';
import { shownName } from '../../../core/contacts/shownName.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { forwardMessages } from '../../../store/thunks/chat/forwardMessages.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Button } from '../../../ui/Button/Button.tsx';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { TextField } from '../../../ui/TextField/TextField.tsx';
import { matchesContact } from '../../contacts/matchesContact.ts';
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

// Where to forward messages: contacts ticked from A to Z (blocked ones left out), with a search, a note sent after
// them, and whether they show as forwarded (offered when one would: theirs, or forwarded already). Sent to one contact,
// their chat opens; to several, this one stays.
export const ForwardDialog = ({ convKey, messages, onClose, onSent }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const list = useAppSelector(state => state.contacts.list);
  const language = useAppSelector(state => state.app.language);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [mark, setMark] = useState(true);
  const collator = new Intl.Collator(language);
  const open = list.filter(contact => !contact.blocked);
  const shown = open
    .filter(contact => matchesContact(contact, query))
    .map(contact => ({ contact, name: contactName(contact, t) }))
    .sort((a, b) => collator.compare(a.name, b.name));

  const toggle = (id: string, on: boolean) => {
    setChosen(current => (on ? [...current, id] : current.filter(other => other !== id)));
  };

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
      {!open.length && <p className={styles.none}>{t('forward.noContacts')}</p>}
      {open.length > 0 && (
        <>
          <TextField
            label={t('contactList.search')}
            value={query}
            onChange={setQuery}
            placeholder={t('contactList.searchPlaceholder')}
          />
          <ul className={styles.list}>
            {shown.map(({ contact, name }) => (
              <li key={contact.id}>
                <label className={styles.row}>
                  <input
                    type="checkbox"
                    checked={chosen.includes(contact.id)}
                    onChange={e => toggle(contact.id, e.target.checked)}
                  />
                  <Avatar picture={contact.picture} name={shownName(contact)} size={36} className={styles.avatar} />
                  <span className={styles.name}>{name}</span>
                  {contact.mood && <span className={styles.mood}>{contact.mood}</span>}
                </label>
              </li>
            ))}
            {!shown.length && <li className={styles.none}>{t('contactList.none')}</li>}
          </ul>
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
