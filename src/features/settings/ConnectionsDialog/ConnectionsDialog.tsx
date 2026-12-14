import { useEffect, useState } from 'react';
import { relayStatus } from '../../../core/nostr/relayStatus.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import styles from '../SettingsDialog/SettingsDialog.module.css';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

// How this device reaches others: the relays now, and connecting by hand-copied codes.
export const ConnectionsDialog = ({ onBack, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [relays, setRelays] = useState(relayStatus);

  useEffect(() => {
    const timer = window.setInterval(() => setRelays(relayStatus()), 2000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <Dialog title={t('settings.connections.title')} onBack={onBack} onClose={onClose}>
      <section className={styles.section}>
        <h3>{t('settings.relays.title')}</h3>
        <p>
          {relays.connected
            ? t('settings.relays.connected', { connected: relays.connected, count: relays.total })
            : t('settings.relays.none')}
        </p>
      </section>
      <section className={styles.section}>
        <h3>{t('settings.manual.title')}</h3>
        <p>{t('settings.manual.text')}</p>
        <Button
          variant={ButtonVariant.Secondary}
          onClick={() => {
            dispatch(selectConversation(MANUAL_KEY));
            onClose();
          }}
        >
          {t('settings.manual.button')}
        </Button>
      </section>
    </Dialog>
  );
};
