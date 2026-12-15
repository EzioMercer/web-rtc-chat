import { useState } from 'react';
import { markAllChatsRead } from '../../../store/thunks/chat/markAllChatsRead.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { ChatPickBar } from '../../contacts/ChatPickBar/ChatPickBar.tsx';
import { AddContactDialog } from '../../contacts/AddContactDialog/AddContactDialog.tsx';
import { Button } from '../../../ui/Button/Button.tsx';
import { ContactList } from '../../contacts/ContactList/ContactList.tsx';
import { ContactsDialog } from '../../contacts/ContactsDialog/ContactsDialog.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { Logo } from '../../../ui/Logo/Logo.tsx';
import { SettingsDialog } from '../../settings/SettingsDialog/SettingsDialog.tsx';
import { useAnyUnread } from '../../contacts/useAnyUnread.ts';
import { FilesMoving } from '../FilesMoving/FilesMoving.tsx';
import { UpdateNotice } from '../UpdateNotice/UpdateNotice.tsx';
import { ClockNotice } from '../ClockNotice/ClockNotice.tsx';
import styles from './Sidebar.module.css';
import { useT } from '../../../hooks/useT.ts';

enum SidebarDialog {
  Add,
  Contacts,
  Settings,
}

export const Sidebar = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [dialog, setDialog] = useState<SidebarDialog | null>(null);
  const anyUnread = useAnyUnread();
  const picking = useAppSelector(state => state.ui.chatPicking !== null);

  return (
    <aside className={styles.sidebar}>
      {picking && <ChatPickBar />}
      {!picking && (
        <div className={styles.header}>
          <h1 className={styles.title}>
            <Logo size={28} />
            P2P Chat
          </h1>
          <div className={styles.actions}>
            {anyUnread && (
              <IconButton
                icon="checkAll"
                label={t('sidebar.markAllRead')}
                onClick={() => dispatch(markAllChatsRead())}
              />
            )}
            <IconButton icon="users" label={t('contactList.title')} onClick={() => setDialog(SidebarDialog.Contacts)} />
            <IconButton
              icon="settings"
              label={t('sidebar.settings')}
              onClick={() => setDialog(SidebarDialog.Settings)}
            />
          </div>
        </div>
      )}
      <div className={styles.add}>
        <Button wide onClick={() => setDialog(SidebarDialog.Add)}>
          <Icon name="userPlus" size={18} />
          {t('sidebar.addContact')}
        </Button>
      </div>
      <FilesMoving />
      <ContactList />
      <ClockNotice />
      <UpdateNotice />
      {dialog === SidebarDialog.Add && <AddContactDialog onClose={() => setDialog(null)} />}
      {dialog === SidebarDialog.Contacts && <ContactsDialog onClose={() => setDialog(null)} />}
      {dialog === SidebarDialog.Settings && <SettingsDialog onClose={() => setDialog(null)} />}
    </aside>
  );
};
