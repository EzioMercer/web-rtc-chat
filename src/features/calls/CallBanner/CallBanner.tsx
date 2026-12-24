import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { hangUp } from '../../../store/thunks/call/hangUp.ts';
import { toggleMic } from '../../../store/thunks/call/toggleMic.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import styles from './CallBanner.module.css';
import { CallStatus } from '../../../store/call/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { contactName } from '../../../store/contacts/contactName.ts';

// A call with a contact whose chat isn't open: says so, and what of us they can see; a tap on it opens that chat. The
// call goes on meanwhile (CallSound), so its two most needed buttons are here too.
export const CallBanner = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { key, status, mic, cam, screen } = useAppSelector(state => state.call);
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
    <section className={styles.banner} aria-label={t('call.label')}>
      <button className={styles.open} type="button" onClick={() => dispatch(selectConversation(key))}>
        <span>
          {text}
          {' · '}
          <b>{t('call.open')}</b>
        </span>
        {!incoming && (screen || cam) && (
          <span className={styles.seen}>{t(screen ? 'call.sharing' : 'call.cameraOn')}</span>
        )}
      </button>
      {!incoming && (
        <div className={styles.buttons}>
          <IconButton
            icon={mic ? 'mic' : 'micOff'}
            label={t(mic ? 'call.mute' : 'call.unmute')}
            variant={mic ? IconButtonVariant.Neutral : IconButtonVariant.Off}
            onClick={() => dispatch(toggleMic())}
          />
          <IconButton
            icon="hangUp"
            label={t('call.hangUp')}
            variant={IconButtonVariant.Danger}
            onClick={() => dispatch(hangUp())}
          />
        </div>
      )}
    </section>
  );
};
