import { useRef, useState } from 'react';
import { shownName } from '../../../core/contacts/shownName.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { getStatusText } from '../../../store/sessions/getStatusText.ts';
import { SessionStatus } from '../../../store/sessions/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { ContactAction } from '../ContactActions/ContactAction.ts';
import { ContactMenu } from '../ContactMenu/ContactMenu.tsx';
import styles from './ContactDialog.module.css';
import { ContactFacts } from './ContactFacts.tsx';
import { ContactMarks } from './ContactMarks.tsx';
import { ContactTabs } from './ContactTabs.tsx';

type Props = {
  id: string;
  onClose: () => void;
};

// This page itself, and what is about the chat list.
const ELSEWHERE = [ContactAction.Info, ContactAction.Read, ContactAction.Unread];

// A contact's own page: their picture, name and mood, when we were last connected to them, what they are to us
// (favourite, verified, snoozed, archived, blocked), then a card with what they told us of themselves, then the
// photos, files, voice messages and links of our chat in tabs (see ContactTabs). What can be done with them is in
// the menu beside the X; the page stays open after it. Opened from their chat's header or their menu
// (`ui.contactPage`), whichever chat is open.
export const ContactDialog = ({ id, onClose }: Props) => {
  const t = useT();
  const today = useToday();
  const [menu, setMenu] = useState(false);
  const more = useRef<HTMLButtonElement>(null);
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === id));
  const status = useAppSelector(state => state.sessions.status[id] ?? SessionStatus.Idle);

  if (!contact) {
    return null;
  }

  const name = contactName(contact, t);
  const options = t('contact.options', { name });

  return (
    <Dialog
      title={t('contactPage.title')}
      actions={(
        <IconButton
          ref={more}
          icon="more"
          label={options}
          variant={IconButtonVariant.Quiet}
          expanded={menu}
          onClick={() => setMenu(!menu)}
        />
      )}
      onClose={onClose}
    >
      {menu && (
        <ContactMenu
          contacts={[contact]}
          anchor={() => more.current}
          name={options}
          onClose={() => setMenu(false)}
          omit={ELSEWHERE}
        />
      )}
      <div className={styles.who}>
        <Avatar picture={contact.picture} name={shownName(contact)} size={112} />
        <h3 className={styles.name}>
          <bdi>{name}</bdi>
          {contact.mood && <span className={styles.mood}>{contact.mood}</span>}
        </h3>
        <p className={styles.status} role="status">{t(getStatusText(status, contact.lastConnected, today))}</p>
        <ContactMarks contact={contact} />
      </div>
      <ContactFacts contact={contact} />
      <ContactTabs id={id} name={name} />
    </Dialog>
  );
};
