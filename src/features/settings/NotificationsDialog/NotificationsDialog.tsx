import { useEffect, useState } from 'react';
import type { PlainKey } from '../../../core/i18n/types.ts';
import { askNotices } from '../../../core/notifications/askNotices.ts';
import { noticeAccess } from '../../../core/notifications/noticeAccess.ts';
import { NoticeAccess } from '../../../core/notifications/types.ts';
import type { NotificationSettings } from '../../../core/settings/types.ts';
import { useT } from '../../../hooks/useT.ts';
import { notificationsChosen } from '../../../store/settings/settingsSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Checkbox } from '../../../ui/Checkbox/Checkbox.tsx';
import { Dialog } from '../../../ui/Dialog/Dialog.tsx';
import { isIosBrowser } from '../../../utils/isIosBrowser.ts';
import styles from '../SettingsDialog/SettingsDialog.module.css';

type Props = {
  // Back to Settings.
  onBack: () => void;
  // Settings closes too.
  onClose: () => void;
};

// How this device tells what is new (see NotificationSettings): in the app, elsewhere on the device, and how much of it
// is shown in either.
export const NotificationsDialog = ({ onBack, onClose }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const chosen = useAppSelector(state => state.settings.notifications);
  const [access, setAccess] = useState(noticeAccess);
  // Turned on here, but the browser didn't allow it.
  const [refused, setRefused] = useState(false);

  // It can be changed in the browser's settings while this is open.
  useEffect(() => {
    const look = () => setAccess(noticeAccess());

    window.addEventListener('focus', look);

    return () => window.removeEventListener('focus', look);
  }, []);

  const box = (name: keyof NotificationSettings, label: PlainKey) => (
    <Checkbox checked={chosen[name]} onChange={value => dispatch(notificationsChosen({ [name]: value }))}>
      {t(label)}
    </Checkbox>
  );

  const chooseSystem = async (on: boolean) => {
    const now = on ? await askNotices() : access;

    setAccess(now);
    setRefused(on && now !== NoticeAccess.Allowed);
    dispatch(notificationsChosen({ system: on && now === NoticeAccess.Allowed }));
  };

  const unsupported = access === NoticeAccess.Unsupported;
  const blocked = refused || (chosen.system && access === NoticeAccess.Blocked);

  return (
    <Dialog title={t('notifications.title')} onBack={onBack} onClose={onClose}>
      <section className={styles.section}>
        <h3>{t('notifications.new.title')}</h3>
        {box('sound', 'notifications.sound')}
        {box('banner', 'notifications.banner')}
        <p>{t('notifications.banner.text')}</p>
      </section>
      <section className={styles.section}>
        <h3>{t('notifications.away.title')}</h3>
        <Checkbox
          checked={chosen.system && access === NoticeAccess.Allowed}
          disabled={unsupported}
          onChange={value => void chooseSystem(value)}
        >
          {t('notifications.system')}
        </Checkbox>
        {blocked && <p className={styles.warn} role="alert">{t('notifications.system.blocked')}</p>}
        <p>
          {t(!unsupported
            ? 'notifications.system.text'
            : isIosBrowser() ? 'notifications.system.ios' : 'notifications.system.unsupported')}
        </p>
      </section>
      <section className={styles.section}>
        <h3>{t('notifications.shown.title')}</h3>
        {box('names', 'notifications.names')}
        {box('text', 'notifications.text')}
        <p>{t('notifications.shown.text')}</p>
      </section>
    </Dialog>
  );
};
