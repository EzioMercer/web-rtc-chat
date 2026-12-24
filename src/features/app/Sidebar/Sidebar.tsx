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
import { BackupJob } from '../../backup/BackupJob/BackupJob.tsx';
import { BackupNotice } from '../../backup/BackupNotice/BackupNotice.tsx';
import { FilesMoving } from '../FilesMoving/FilesMoving.tsx';
import { UpdateNotice } from '../UpdateNotice/UpdateNotice.tsx';
import { ClockNotice } from '../ClockNotice/ClockNotice.tsx';
import { WindowBoundary } from '../../../ui/WindowBoundary/WindowBoundary.tsx';
import styles from './Sidebar.module.css';
import { useT } from '../../../hooks/useT.ts';
import { cx } from '../../../utils/cx.ts';

enum SidebarDialog {
  Add,
  Contacts,
  Settings,
}

type Props = {
  className: string;
  // It is the page's main part now, for screen readers; otherwise it is beside it.
  main: boolean;
};

export const Sidebar = ({ className, main }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [dialog, setDialog] = useState<SidebarDialog | null>(null);
  const anyUnread = useAnyUnread();
  const picking = useAppSelector(state => state.ui.chatPicking !== null);

  const close = () => setDialog(null);

  return (
    <div className={cx(styles.sidebar, className)} role={main ? 'main' : 'complementary'}>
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
      <BackupJob />
      <ContactList />
      <BackupNotice />
      <ClockNotice />
      <UpdateNotice />
      {dialog !== null && (
        <WindowBoundary onClose={close}>
          {dialog === SidebarDialog.Add && <AddContactDialog onClose={close} />}
          {dialog === SidebarDialog.Contacts && <ContactsDialog onClose={close} />}
          {dialog === SidebarDialog.Settings && <SettingsDialog onClose={close} />}
        </WindowBoundary>
      )}
    </div>
  );
};
