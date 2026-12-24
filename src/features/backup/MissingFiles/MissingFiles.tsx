import { useEffect } from 'react';
import { useFormat } from '../../../hooks/useFormat.ts';
import { useT } from '../../../hooks/useT.ts';
import { JobKind } from '../../../store/backup/JobKind.ts';
import { syncRestores } from '../../../store/thunks/backup/syncRestores.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';

// In Settings: the backups restored here whose files aren't all here, and how to bring them. Not while they come: the
// bar above the chats tells about those.
export const MissingFiles = () => {
  const t = useT();
  const format = useFormat();
  const dispatch = useAppDispatch();
  const missing = useAppSelector(state => state.backup.missing);
  const coming = useAppSelector(state => state.backup.job?.kind === JobKind.Restoring);

  // Some may have been deleted since.
  useEffect(() => {
    dispatch(syncRestores());
  }, [dispatch]);

  return !coming && missing.map(({ id, at, files, bytes }) => (
    <p key={id}>{t('restore.missing', { count: files, size: { bytes }, date: format.date(at, true) })}</p>
  ));
};
