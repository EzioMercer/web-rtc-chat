import type { Contact } from '../../../core/contacts/types.ts';
import { useT } from '../../../hooks/useT.ts';
import type { ContactAction } from '../ContactActions/ContactAction.ts';
import { useContactActions } from '../ContactActions/useContactActions.tsx';
import { Menu } from '../../../ui/Menu/Menu.tsx';
import { MenuItem } from '../../../ui/Menu/MenuItem.tsx';

type Props = {
  // One chat's, or the selected chats' (see ChatPickBar).
  contacts: Contact[];
  // The button that opens it, and what it says.
  anchor: () => HTMLElement | null;
  name: string;
  // The menu closes, nothing done (a click beside it, a question cancelled).
  onClose: () => void;
  // Something was done; closing the menu if not given.
  onDone?: () => void;
  // One chat's menu: Select starts selecting chats with it.
  onSelect?: () => void;
  // Shown elsewhere (the bar's own buttons).
  omit?: ContactAction[];
};

// The actions on a chat (see contactActions), or on the selected chats: Select (one chat's), the contact's page (one
// only), mark as read or unread, rename (one only), favourite, snooze, archive, delete the chat, block and delete the
// contact. Those that delete or block ask first, and Snooze asks for how long, the menu giving way to the question.
export const ContactMenu = ({ contacts, anchor, name, onClose, onDone = onClose, onSelect, omit = [] }: Props) => {
  const t = useT();
  const { actions, label, danger, run, dialog } = useContactActions(contacts, onDone, onClose);

  return dialog ?? (
    <Menu label={name} anchor={anchor} end onClose={onClose}>
      {onSelect && <MenuItem onPick={onSelect}>{t('menu.select')}</MenuItem>}
      {actions.filter(action => !omit.includes(action)).map(action => (
        <MenuItem key={action} danger={danger(action)} onPick={() => run(action)}>{label(action)}</MenuItem>
      ))}
    </Menu>
  );
};
