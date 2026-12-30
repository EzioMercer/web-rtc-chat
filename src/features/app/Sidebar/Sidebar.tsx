import { useState } from 'react';
import { markAllChatsRead } from '../../../store/thunks/chat/markAllChatsRead.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { ChatPickBar } from '../../contacts/ChatPickBar/ChatPickBar.tsx';
import { Button } from '../../../ui/Button/Button.tsx';
import { ContactList } from '../../contacts/ContactList/ContactList.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { Logo } from '../../../ui/Logo/Logo.tsx';
import { useAnyUnread } from '../../contacts/useAnyUnread.ts';
import { SearchField } from '../../search/SearchField/SearchField.tsx';
import { BackupJob } from '../../backup/BackupJob/BackupJob.tsx';
import { BackupNotice } from '../../backup/BackupNotice/BackupNotice.tsx';
import { UpdateNotice } from '../UpdateNotice/UpdateNotice.tsx';
import { ClockNotice } from '../ClockNotice/ClockNotice.tsx';
import styles from './Sidebar.module.css';
import { useT } from '../../../hooks/useT.ts';
import { cx } from '../../../utils/cx.ts';
import { laterWindows } from '../../later/laterWindows.ts';
import { Later } from '../../../ui/Later/Later.tsx';
import { LaterWindow } from '../../../ui/LaterWindow/LaterWindow.tsx';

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

  const search = useAppSelector(state => state.ui.search);
  const searching = search.trim() !== '';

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
      <SearchField />
      {!searching && (
        <div className={styles.add}>
          <Button wide onClick={() => setDialog(SidebarDialog.Add)}>
            <Icon name="userPlus" size={18} />
            {t('sidebar.addContact')}
          </Button>
        </div>
      )}
      <BackupJob />
      {searching
        ? <Later file={laterWindows}>{({ SearchResults }) => <SearchResults typed={search} />}</Later>
        : <ContactList />}
      <BackupNotice />
      <ClockNotice />
      <UpdateNotice />
      {dialog !== null && (
        <LaterWindow file={laterWindows} onClose={close}>
          {({ AddContactDialog, ContactsDialog, SettingsDialog }) => {
            switch (dialog) {
              case SidebarDialog.Add:
                return <AddContactDialog onClose={close} />;
              case SidebarDialog.Contacts:
                return <ContactsDialog onClose={close} />;
              case SidebarDialog.Settings:
                return <SettingsDialog onClose={close} />;
            }
          }}
        </LaterWindow>
      )}
    </div>
  );
};
