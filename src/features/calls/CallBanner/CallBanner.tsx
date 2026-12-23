import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import styles from './CallBanner.module.css';
import { CallStatus } from '../../../store/call/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';

// A call with a contact whose chat isn't open: show it, with a way to get there.
export const CallBanner = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { key, status } = useAppSelector(state => state.call);
  const selected = useAppSelector(state => state.ui.selected);
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === key));

  if (!key || status === CallStatus.Idle || key === selected) {
    return null;
  }

  const incoming = status === CallStatus.Incoming;
  const name = contact ? contactName(contact, t) : t('call.someone');
  const text = key === MANUAL_KEY
    ? t(incoming ? 'call.bannerIncomingManual' : 'call.bannerActiveManual')
    : t(incoming ? 'call.bannerIncoming' : 'call.bannerActive', { name });

  return (
    <section className={styles.place} aria-label={t('call.label')}>
      <button className={styles.banner} type="button" onClick={() => dispatch(selectConversation(key))}>
        {text}
        {' · '}
        <b>{t('call.open')}</b>
      </button>
    </section>
  );
};
