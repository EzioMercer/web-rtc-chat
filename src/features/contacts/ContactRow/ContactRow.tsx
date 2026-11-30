import { useState, type PointerEvent, type MouseEvent } from 'react';
import type { Contact } from '../../../store/contacts/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { cx } from '../../../utils/cx.ts';
import { ContactMenu } from '../ContactMenu/ContactMenu.tsx';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { SessionStatus } from '../../../store/sessions/types.ts';
import { useUnread } from '../useUnread.ts';
import styles from './ContactRow.module.css';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { shownName } from '../../../store/contacts/shownName.ts';

type Props = {
  contact: Contact;
  selected: boolean;
  dragging: boolean;
  onOpen: () => void;
  // Drag-to-reorder handlers from useDragSort.
  sortProps: Record<string, unknown>;
};

// One contact in the list: picture, name with their mood, status, a mark when blocked, and unread count, or a dot when
// marked as unread (never a message preview).
// The status dot's colour (grey otherwise).
const DOT_CLASSES: Partial<Record<SessionStatus, string>> = {
  [SessionStatus.Connecting]: styles.connecting,
  [SessionStatus.Connected]: styles.connected,
};

export const ContactRow = ({ contact, selected, dragging, onOpen, sortProps }: Props) => {
  const t = useT();
  const status = useAppSelector(state => state.sessions.status[contact.id] ?? SessionStatus.Idle);
  const { count, dot } = useUnread(contact.id);
  const unread = count > 0 || dot;
  const [menu, setMenu] = useState(false);

  const name = contactName(contact, t);

  const stop = (e: PointerEvent | MouseEvent) => e.stopPropagation();

  return (
    // The row holds two buttons side by side (open the chat, and its menu), never one inside the other.
    <div className={cx(styles.row, selected && styles.selected, dragging && styles.dragging)} {...sortProps}>
      <button
        className={styles.open}
        type="button"
        aria-label={count > 0
          ? t('contact.unreadCount', { name, count })
          : dot ? t('contact.unread', { name }) : contact.blocked ? t('contact.blockedName', { name }) : name}
        onClick={onOpen}
      >
        <Avatar picture={contact.picture} name={shownName(contact)} size={40} className={styles.avatar}>
          <span className={cx(styles.dot, DOT_CLASSES[status])} />
        </Avatar>
        <span className={styles.title}>
          <span className={styles.name}>{name}</span>
          {contact.mood && <span className={styles.mood}>{contact.mood}</span>}
        </span>
        {contact.blocked && (
          <span className={styles.blocked} title={t('contact.blocked')}><Icon name="block" size={16} /></span>
        )}
        {contact.favourite && (
          <span className={styles.star} title={t('contact.isFavourite')}><Icon name="star" size={14} /></span>
        )}
        {contact.verified && (
          <span className={styles.verified} title={t('contact.verified')}><Icon name="shieldCheck" size={16} /></span>
        )}
        {unread && (
          <span className={styles.unread} aria-hidden="true">
            {count || null}
          </span>
        )}
      </button>
      <button
        className={styles.more}
        type="button"
        aria-label={t('contact.options', { name })}
        onPointerDown={stop}
        onClick={(e) => {
          stop(e);
          setMenu(!menu);
        }}
      >
        <Icon name="more" />
      </button>
      {menu && <ContactMenu contact={contact} onClose={() => setMenu(false)} />}
    </div>
  );
};
