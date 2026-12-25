import { chatOf } from '../../../core/chat/chatOf.ts';
import { useState, type ReactNode } from 'react';
import { isSnoozed } from '../../../core/contacts/isSnoozed.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { markedUnread } from '../../../store/chat/chatSlice.ts';
import { markChatsRead } from '../../../store/thunks/seen/markChatsRead.ts';
import { isUnread } from '../../../store/chat/isUnread.ts';
import { archivedSet, favouriteSet, snoozedSet } from '../../../store/contacts/contactsSlice.ts';
import { unblockContact } from '../../../store/thunks/contact/unblockContact.ts';
import { contactPageOpened } from '../../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { useT } from '../../../hooks/useT.ts';
import { BlockDialog } from '../BlockDialog/BlockDialog.tsx';
import { DeleteContactDialog } from '../DeleteContactDialog/DeleteContactDialog.tsx';
import { RemoveChatDialog } from '../RemoveChatDialog/RemoveChatDialog.tsx';
import { RenameDialog } from '../RenameDialog/RenameDialog.tsx';
import { SnoozeDialog } from '../SnoozeDialog/SnoozeDialog.tsx';
import { useSnoozeTime } from '../../../hooks/useSnoozeTime.ts';
import { ContactAction } from './ContactAction.ts';
import { contactActions } from './contactActions.ts';

// Each action's words in a menu, for one chat (see `label` for several).
const LABELS: Record<ContactAction, PlainKey> = {
  [ContactAction.Info]: 'contactPage.title',
  [ContactAction.Read]: 'contact.markRead',
  [ContactAction.Unread]: 'contact.markUnread',
  [ContactAction.Rename]: 'contact.rename',
  [ContactAction.Favourite]: 'contact.favourite',
  [ContactAction.Unfavourite]: 'contact.unfavourite',
  [ContactAction.Snooze]: 'contact.snooze',
  [ContactAction.Unsnooze]: 'contact.unsnooze',
  [ContactAction.Archive]: 'contact.archive',
  [ContactAction.Unarchive]: 'contact.unarchive',
  [ContactAction.RemoveChat]: 'contact.removeChat',
  [ContactAction.Block]: 'contact.block',
  [ContactAction.Unblock]: 'contact.unblock',
  [ContactAction.Delete]: 'contact.delete',
};

// Those that delete or cut someone off, drawn in red.
const DANGER = new Set([ContactAction.RemoveChat, ContactAction.Block, ContactAction.Delete]);

// The actions on one chat or several (see contactActions), for its menu and the selected chats' bar: `run` does one,
// asking first where it deletes, blocks, renames or snoozes (`dialog`, to be shown by the caller while it isn't null).
// `onDone` once something was done; `onCancel` when nothing was: its question was closed, or it only opened their page.
export const useContactActions = (contacts: Contact[], onDone: () => void, onCancel: () => void) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [asking, setAsking] = useState<ContactAction | null>(null);
  const unread = useAppSelector(({ chat }) => contacts.some(({ id }) => isUnread(chatOf(chat, id))));
  const time = useSnoozeTime(contacts);
  const ids = contacts.map(contact => contact.id);

  const run = (action: ContactAction) => {
    if (action === ContactAction.Info) {
      dispatch(contactPageOpened(ids[0]));
      onCancel();

      return;
    }

    if (action === ContactAction.Read) {
      dispatch(markChatsRead(ids));
    } else if (action === ContactAction.Unread) {
      ids.forEach(id => dispatch(markedUnread(id)));
    } else if (action === ContactAction.Favourite || action === ContactAction.Unfavourite) {
      ids.forEach(id => dispatch(favouriteSet({ id, favourite: action === ContactAction.Favourite })));
    } else if (action === ContactAction.Archive || action === ContactAction.Unarchive) {
      ids.forEach(id => dispatch(archivedSet({ id, archived: action === ContactAction.Archive })));
    } else if (action === ContactAction.Unsnooze) {
      ids.forEach(id => dispatch(snoozedSet({ id, until: null })));
    } else if (action === ContactAction.Unblock) {
      ids.forEach(id => void dispatch(unblockContact(id)));
    } else {
      setAsking(action);

      return;
    }

    onDone();
  };

  const done = () => {
    setAsking(null);
    onDone();
  };

  const cancel = () => {
    setAsking(null);
    onCancel();
  };

  const dialog = (): ReactNode => {
    if (asking === ContactAction.Rename && contacts.length === 1) {
      return <RenameDialog contact={contacts[0]} onClose={cancel} onSaved={done} />;
    }

    if (asking === ContactAction.Snooze) {
      return (
        <SnoozeDialog
          contacts={contacts.filter(contact => !isSnoozed(contact, time))}
          onDone={done}
          onCancel={cancel}
        />
      );
    }

    if (asking === ContactAction.RemoveChat) {
      return <RemoveChatDialog contacts={contacts} onDone={done} onCancel={cancel} />;
    }

    if (asking === ContactAction.Block) {
      return (
        <BlockDialog contacts={contacts.filter(contact => !contact.blocked)} onDone={done} onCancel={cancel} />
      );
    }

    if (asking === ContactAction.Delete) {
      return <DeleteContactDialog contacts={contacts} onDone={done} onCancel={cancel} />;
    }

    return null;
  };

  return {
    actions: contactActions(contacts, unread, time),
    // The words that name what is deleted count it: "Delete chats", "Delete contacts" for several.
    label: (action: ContactAction) => {
      if (contacts.length > 1 && action === ContactAction.RemoveChat) {
        return t('contacts.removeChats.label', { count: contacts.length });
      }

      if (contacts.length > 1 && action === ContactAction.Delete) {
        return t('contacts.deleteMany.label', { count: contacts.length });
      }

      return t(LABELS[action]);
    },
    danger: (action: ContactAction) => DANGER.has(action),
    run,
    dialog: dialog(),
  };
};
