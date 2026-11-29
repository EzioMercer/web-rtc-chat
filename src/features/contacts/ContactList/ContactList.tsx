import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { cx } from '../../../utils/cx.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { ContactGroup } from './ContactGroup.tsx';
import styles from './ContactList.module.css';
import { useUnread } from '../useUnread.ts';
import { ManualStatus } from '../../../store/manual/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { Rich } from '../../../ui/Rich/Rich.tsx';

export const ContactList = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const list = useAppSelector(state => state.contacts.list);
  const selected = useAppSelector(state => state.ui.selected);
  const manualActive = useAppSelector(state => state.manual.status !== ManualStatus.Idle);
  const { count: manualUnread } = useUnread(MANUAL_KEY);
  const favourites = list.filter(contact => contact.favourite);
  const others = list.filter(contact => !contact.favourite);

  return (
    <nav className={styles.list} aria-label={t('contacts.label')}>
      {(manualActive || selected === MANUAL_KEY) && (
        <button
          className={cx(styles.manual, selected === MANUAL_KEY && styles.selected)}
          type="button"
          onClick={() => dispatch(selectConversation(MANUAL_KEY))}
        >
          <Icon name="link" />
          <span>{t('contacts.manual')}</span>
          {manualUnread > 0 && <span className={styles.unread}>{manualUnread}</span>}
        </button>
      )}
      <ContactGroup title={favourites.length ? t('contacts.favourites') : null} contacts={favourites} />
      <ContactGroup title={favourites.length && others.length ? t('contacts.others') : null} contacts={others} />
      {!list.length && (
        <p className={styles.empty}>
          <Rich text={t('contacts.empty')} parts={{ add: <b>{t('contacts.emptyAdd')}</b> }} />
        </p>
      )}
    </nav>
  );
};
