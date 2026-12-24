import { useState } from 'react';
import { useNewVersion } from '../useNewVersion.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { Notice } from '../../../ui/Notice/Notice.tsx';
import { reloadApp } from '../../../core/update/reloadApp.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';

// Says that a new version is out. Reloading is optional: saved chats stay, but files on their way stop (and a
// temporary identity loses everything). It waits while a backup is made or restored: reloading would break it off.
export const UpdateNotice = () => {
  const t = useT();
  const latest = useNewVersion();
  const temporary = useAppSelector(state => state.app.mode === ProtectionMode.Temporary);
  const working = useAppSelector(state => state.backup.job !== null);
  const [dismissed, setDismissed] = useState<string | null>(null);

  if (!latest || latest.version === dismissed || working) {
    return null;
  }

  const reload = () => (latest.kept ? window.location.reload() : reloadApp());

  const loses = t(temporary ? 'update.temporary' : 'update.stay');

  return (
    <Notice
      actions={(
        <>
          <Button variant={ButtonVariant.Ghost} onClick={() => setDismissed(latest.version)}>
            {t('update.later')}
          </Button>
          <Button onClick={reload}>{t('update.reload')}</Button>
        </>
      )}
    >
      <b>{t('update.title')}</b>
      {` ${loses}`}
    </Notice>
  );
};
