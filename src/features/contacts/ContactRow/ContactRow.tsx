import { useId, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { isSnoozed } from '../../../core/contacts/isSnoozed.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { cx } from '../../../utils/cx.ts';
import { ContactMenu } from '../ContactMenu/ContactMenu.tsx';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { SessionStatus } from '../../../store/sessions/types.ts';
import { SnoozeMark } from '../SnoozeMark/SnoozeMark.tsx';
import { UnreadBadge } from '../UnreadBadge/UnreadBadge.tsx';
import { useSnoozeTime } from '../../../hooks/useSnoozeTime.ts';
import { useUnread } from '../useUnread.ts';
import styles from './ContactRow.module.css';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';
import { shownName } from '../../../core/contacts/shownName.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { chatPickToggled } from '../../../store/ui/uiSlice.ts';
import { HOLD_MS, HOLD_SLOP } from '../config.ts';

type Props = {
  contact: Contact;
};

// The status dot's colour (grey otherwise).
const DOT_CLASSES: Partial<Record<SessionStatus, string>> = {
  [SessionStatus.Connecting]: styles.connecting,
  [SessionStatus.Connected]: styles.connected,
};

// One chat in the list: picture, name with their mood, status, marks when blocked or snoozed, and unread count (grey
// when snoozed), or a dot when marked as unread (never a message preview). A tap opens it. Held with a finger, Ctrl- or
// Cmd-clicked, or from its menu's Select, it starts selecting chats (see ChatPickBar); then a tap ticks or unticks it,
// and its menu gives way to its tick.
export const ContactRow = ({ contact }: Props) => {
  const t = useT();
  const dispatch = useAppDispatch();
  const status = useAppSelector(state => state.sessions.status[contact.id] ?? SessionStatus.Idle);
  const selected = useAppSelector(state => state.ui.selected === contact.id);
  const picking = useAppSelector(state => state.ui.chatPicking !== null);
  const ticked = useAppSelector(state => state.ui.chatPicking?.includes(contact.id) === true);
  const { count, dot } = useUnread(contact.id);
  const unread = count > 0 || dot;
  const snoozed = isSnoozed(contact, useSnoozeTime([contact]));
  const [menu, setMenu] = useState(false);
  // A finger held on the row (its timer and where it started), and whether it was held long enough: then the click
  // that follows it lifting only ends it.
  const hold = useRef<{ timer: number; x: number; y: number } | null>(null);
  const held = useRef(false);
  const more = useRef<HTMLButtonElement>(null);
  const marksId = useId();
  const snoozeId = useId();

  const name = contactName(contact, t);

  const stop = (e: PointerEvent | MouseEvent) => e.stopPropagation();

  const endHold = () => {
    if (hold.current) {
      window.clearTimeout(hold.current.timer);
      hold.current = null;
    }
  };

  const down = (e: PointerEvent) => {
    endHold();
    held.current = false;

    if (e.pointerType === 'mouse' || e.button !== 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      hold.current = null;
      held.current = true;
      navigator.vibrate?.(20);
      dispatch(chatPickToggled(contact.id));
    }, HOLD_MS);

    hold.current = { timer, x: e.clientX, y: e.clientY };
  };

  const move = (e: PointerEvent) => {
    const start = hold.current;

    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > HOLD_SLOP) {
      endHold();
    }
  };

  const click = (e: MouseEvent) => {
    if (held.current) {
      held.current = false;
    } else if (picking || e.ctrlKey || e.metaKey) {
      dispatch(chatPickToggled(contact.id));
    } else {
      dispatch(selectConversation(contact.id));
    }
  };

  const label = () => {
    if (count > 0) {
      return t('contact.unreadCount', { name, count });
    }

    return dot ? t('contact.unread', { name }) : contact.blocked ? t('contact.blockedName', { name }) : name;
  };

  // What the dot and the icons show, for screen readers (the snooze's says it itself).
  const marks = [
    status === SessionStatus.Connected && t('status.online'),
    status === SessionStatus.Connecting && t('connect.connecting'),
    contact.favourite && t('contact.isFavourite'),
    contact.verified && t('contact.verified'),
  ].filter(Boolean).join(', ');
  const describedBy = [marks ? marksId : '', snoozed ? snoozeId : ''].filter(Boolean).join(' ');

  return (
    // The row holds two buttons side by side (open the chat, and its menu), never one inside the other.
    <div
      className={cx(styles.row, selected && styles.selected, ticked && styles.ticked)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={endHold}
      onPointerCancel={endHold}
      // A held finger selects the chat: the phone's own menu would come with it.
      onContextMenu={e => (hold.current || held.current) && e.preventDefault()}
    >
      <button
        className={styles.open}
        type="button"
        role={picking ? 'checkbox' : undefined}
        aria-checked={picking ? ticked : undefined}
        aria-label={label()}
        aria-describedby={describedBy || undefined}
        aria-current={(selected && !picking) || undefined}
        onClick={click}
      >
        <Avatar picture={contact.picture} name={shownName(contact)} size={40}>
          {DOT_CLASSES[status] && <span className={cx(styles.dot, DOT_CLASSES[status])} />}
        </Avatar>
        <span className={styles.title}>
          <span className={styles.name}>{name}</span>
          {contact.mood && <span className={styles.mood}>{contact.mood}</span>}
        </span>
        {contact.blocked && (
          <span className={styles.blocked} title={t('contact.blocked')}><Icon name="block" size={16} /></span>
        )}
        {snoozed && <SnoozeMark until={contact.snoozedUntil ?? 0} id={snoozeId} />}
        {contact.favourite && (
          <span className={styles.star} title={t('contact.isFavourite')}><Icon name="star" size={14} /></span>
        )}
        {contact.verified && (
          <span className={styles.verified} title={t('contact.verified')}><Icon name="shieldCheck" size={16} /></span>
        )}
        {/* A word of its own, not the end of the one before. */}
        {' '}
        {unread && <UnreadBadge count={count} quiet={snoozed} />}
        {picking && (
          <span className={styles.tick} aria-hidden="true">
            {ticked && <Icon name="check" size={14} />}
          </span>
        )}
      </button>
      {marks && <Hidden id={marksId}>{marks}</Hidden>}
      {!picking && (
        <button
          ref={more}
          className={styles.more}
          type="button"
          aria-label={t('contact.options', { name })}
          aria-haspopup="menu"
          aria-expanded={menu}
          onPointerDown={stop}
          onClick={(e) => {
            stop(e);
            setMenu(!menu);
          }}
        >
          <Icon name="more" />
        </button>
      )}
      {menu && !picking && (
        <ContactMenu
          contacts={[contact]}
          anchor={() => more.current}
          name={t('contact.options', { name })}
          onClose={() => setMenu(false)}
          onSelect={() => {
            setMenu(false);
            dispatch(chatPickToggled(contact.id));
          }}
        />
      )}
    </div>
  );
};
