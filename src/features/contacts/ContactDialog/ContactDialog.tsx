import { useId, useState } from 'react';
import { Shelf } from '../../../core/chat/Shelf.ts';
import { shownName } from '../../../core/contacts/shownName.ts';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { useToday } from '../../../hooks/useToday.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { getStatusText } from '../../../store/sessions/getStatusText.ts';
import { SessionStatus } from '../../../store/sessions/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import type { IconName } from '../../../ui/Icon/paths.ts';
import { PartBoundary } from '../../../ui/PartBoundary/PartBoundary.tsx';
import { SegmentedControl } from '../../../ui/SegmentedControl/SegmentedControl.tsx';
import { SegmentKind } from '../../../ui/SegmentedControl/SegmentKind.ts';
import { tabId } from '../../../ui/SegmentedControl/tabId.ts';
import { ContactShelf } from '../ContactShelf/ContactShelf.tsx';
import { ContactButtons } from './ContactButtons.tsx';
import styles from './ContactDialog.module.css';
import { ContactFacts } from './ContactFacts.tsx';
import { ContactTab } from './ContactTab.ts';

type Props = {
  id: string;
  onClose: () => void;
};

const TABS: { value: ContactTab; key: PlainKey }[] = [
  { value: ContactTab.Info, key: 'contactPage.info' },
  { value: ContactTab.Media, key: 'contactPage.media' },
  { value: ContactTab.Files, key: 'contactPage.files' },
  { value: ContactTab.Voice, key: 'contactPage.voice' },
  { value: ContactTab.Links, key: 'contactPage.links' },
];

const SHELVES = {
  [ContactTab.Media]: Shelf.Media,
  [ContactTab.Files]: Shelf.Files,
  [ContactTab.Voice]: Shelf.Voice,
  [ContactTab.Links]: Shelf.Links,
} as const;

// A contact's own page: their picture, name and mood, when we were last connected to them, what they are to us
// (favourite, verified, archived, blocked), then in tabs what they told us of themselves with what can be done with
// them, and the photos, files, voice messages and links of our chat (see ContactShelf). Opened from their chat's header
// or their menu (`ui.contactPage`), whichever chat is open.
export const ContactDialog = ({ id, onClose }: Props) => {
  const t = useT();
  const today = useToday();
  const [tab, setTab] = useState(ContactTab.Info);
  const panel = useId();
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === id));
  const status = useAppSelector(state => state.sessions.status[id] ?? SessionStatus.Idle);

  if (!contact) {
    return null;
  }

  const marks: { icon: IconName; text: PlainKey; on: boolean }[] = [
    { icon: 'star', text: 'contact.isFavourite', on: contact.favourite },
    { icon: 'shieldCheck', text: 'contact.verified', on: contact.verified },
    { icon: 'archive', text: 'contacts.archived', on: contact.archived },
    { icon: 'block', text: 'contact.blocked', on: contact.blocked },
  ];

  return (
    <Dialog title={t('contactPage.title')} onClose={onClose}>
      <div className={styles.who}>
        <Avatar picture={contact.picture} name={shownName(contact)} size={112} />
        <h3 className={styles.name}>
          <bdi>{contactName(contact, t)}</bdi>
          {contact.mood && <span className={styles.mood}>{contact.mood}</span>}
        </h3>
        <p className={styles.status} role="status">{t(getStatusText(status, contact.lastConnected, today))}</p>
        {/* Said when a button below changes them. */}
        <ul className={styles.marks} aria-live="polite">
          {marks.filter(({ on }) => on).map(({ icon, text }) => (
            <li key={text}>
              <Icon name={icon} size={16} />
              {t(text)}
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.tabs}>
        <SegmentedControl
          kind={SegmentKind.Tabs}
          label={t('contactPage.title')}
          panel={panel}
          wide
          byText
          options={TABS.map(({ value, key }) => ({ value, label: t(key) }))}
          value={tab}
          onChange={setTab}
        />
      </div>
      <div
        id={panel}
        className={styles.panel}
        role="tabpanel"
        aria-labelledby={tabId(panel, tab)}
        // A list may be empty, with nothing else to stop at that would say so.
        tabIndex={tab === ContactTab.Info ? undefined : 0}
      >
        {tab === ContactTab.Info
          ? (
              <>
                <ContactFacts contact={contact} />
                <ContactButtons contact={contact} />
              </>
            )
          : (
              <PartBoundary of={tab}>
                <ContactShelf key={tab} chat={id} name={contactName(contact, t)} shelf={SHELVES[tab]} />
              </PartBoundary>
            )}
      </div>
    </Dialog>
  );
};
