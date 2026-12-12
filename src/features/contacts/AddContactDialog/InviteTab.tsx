import { useEffect, useState } from 'react';
import { createInvite } from '../../../store/thunks/invite/createInvite.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { CopyButton } from '../../../ui/CopyButton/CopyButton.tsx';
import { QrCode } from '../../../ui/QrCode/QrCode.tsx';
import { formatRemaining } from './formatRemaining.ts';
import styles from './AddContactDialog.module.css';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';
import { Rich } from '../../../ui/Rich/Rich.tsx';
import { now } from '../../../core/time/now.ts';

// Shows our single-use invite as a QR code and a link.
export const InviteTab = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const mine = useAppSelector(state => state.invites.mine);
  const [time, setTime] = useState(now);

  useEffect(() => {
    if (!mine) {
      void dispatch(createInvite());
    }
  }, [dispatch, mine]);

  useEffect(() => {
    const timer = window.setInterval(() => setTime(now()), 1000);

    return () => window.clearInterval(timer);
  }, []);

  if (!mine) {
    return <p className={styles.muted}>{t('invite.creating')}</p>;
  }

  const share = () => navigator.share?.({ title: t('invite.shareTitle'), url: mine.link }).catch(() => undefined);

  return (
    <>
      <QrCode text={mine.link} />
      <p className={styles.muted}>
        <Rich
          text={t('invite.how')}
          parts={{ inPerson: <b>{t('invite.inPerson')}</b>, br: <br />, remotely: <b>{t('invite.remotely')}</b> }}
        />
      </p>
      <div className={styles.linkRow}>
        <input
          className={styles.link}
          value={mine.link}
          readOnly
          dir="ltr"
          aria-label={t('invite.link')}
          onFocus={e => e.target.select()}
        />
        <CopyButton text={mine.link} />
      </div>
      {'share' in navigator && <Button variant={ButtonVariant.Secondary} onClick={share}>{t('invite.share')}</Button>}
      <p className={styles.muted}>
        {t('invite.single', { time: formatRemaining(mine.expiresAt - time) })}
      </p>
      <Button variant={ButtonVariant.Ghost} onClick={() => void dispatch(createInvite())}>
        {t('invite.new')}
      </Button>
    </>
  );
};
