import { useState } from 'react';
import { useNewVersion } from '../useNewVersion.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import styles from './UpdateNotice.module.css';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';

// Says that a new version is out. Reloading is optional: saved chats stay, but files on their way stop (and a
// temporary identity loses everything).
export const UpdateNotice = () => {
  const t = useT();
  const latest = useNewVersion();
  const temporary = useAppSelector(state => state.app.mode === ProtectionMode.Temporary);
  const [dismissed, setDismissed] = useState<string | null>(null);

  if (!latest || latest === dismissed) {
    return null;
  }

  const loses = t(temporary ? 'update.temporary' : 'update.stay');

  return (
    <div className={styles.notice} role="status">
      <span>
        <b>{t('update.title')}</b>
        {` ${loses}`}
      </span>
      <div className={styles.actions}>
        <Button variant={ButtonVariant.Ghost} onClick={() => setDismissed(latest)}>{t('update.later')}</Button>
        <Button onClick={() => window.location.reload()}>{t('update.reload')}</Button>
      </div>
    </div>
  );
};
