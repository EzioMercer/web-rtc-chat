import { useT } from '../../../hooks/useT.ts';
import { resultClosed } from '../../../store/backup/backupSlice.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { Notice } from '../../../ui/Notice/Notice.tsx';
import { resultText } from '../resultText.ts';

// How a backup made in the background ended, or a restore whose files didn't all come (see BackupResult). It stays
// until it is closed: whoever began it may be anywhere in the app, or away.
export const BackupNotice = () => {
  const t = useT();
  const dispatch = useAppDispatch();
  const result = useAppSelector(state => state.backup.result);

  if (!result) {
    return null;
  }

  const { title, text } = resultText(t, result);

  return (
    <Notice
      actions={(
        <Button variant={ButtonVariant.Ghost} onClick={() => dispatch(resultClosed())}>{t('common.close')}</Button>
      )}
    >
      <b>{title}</b>
      {` ${text}`}
    </Notice>
  );
};
