import { useState } from 'react';
import type { Contact } from '../../../core/contacts/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { deleteChatForEveryone } from '../../../store/thunks/chat/deleteChatForEveryone.ts';
import { removeChat } from '../../../store/thunks/chat/removeChat.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { ConfirmDialog } from '../../../ui/ConfirmDialog/ConfirmDialog.tsx';

type Props = {
  contacts: Contact[];
  onDone: () => void;
  onCancel: () => void;
};

// Delete chat, for one chat or several: asked first. "Delete for everyone" is offered while any of them isn't
// blocked, and only tells those (see deleteChatForEveryone); a blocked contact's chat goes from this device only, and
// the question says so.
export const RemoveChatDialog = ({ contacts, onDone, onCancel }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [ticked, setTicked] = useState(false);
  const one = contacts.length === 1 ? contacts[0] : null;
  const reachable = contacts.filter(contact => !contact.blocked);
  const everyone = ticked && reachable.length > 0;

  const text = () => {
    if (one) {
      return t(everyone ? 'contact.removeChat.textEveryone' : 'contact.removeChat.text');
    }

    if (!everyone) {
      return t('contacts.removeChats.text');
    }

    return t(reachable.length < contacts.length
      ? 'contacts.removeChats.textEveryoneSome'
      : 'contacts.removeChats.textEveryone');
  };

  return (
    <ConfirmDialog
      title={one
        ? t('contact.removeChat.title', { name: contactName(one, t) })
        : t('contacts.removeChats.title', { count: contacts.length })}
      confirmLabel={t('contact.removeChat.confirm')}
      danger
      option={reachable.length > 0 && (
        <Checkbox checked={ticked} onChange={setTicked}>{t('contact.removeChat.everyone')}</Checkbox>
      )}
      onConfirm={() => {
        contacts.forEach(contact => dispatch(everyone && !contact.blocked
          ? deleteChatForEveryone(contact.id)
          : removeChat(contact.id)));
        onDone();
      }}
      onCancel={onCancel}
    >
      {text()}
    </ConfirmDialog>
  );
};
