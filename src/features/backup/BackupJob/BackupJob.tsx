import { useT } from '../../../hooks/useT.ts';
import { JobKind } from '../../../store/backup/JobKind.ts';
import { backupRun } from '../../../store/thunks/backup/backupRun.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { BackgroundBar } from '../../../ui/BackgroundBar/BackgroundBar.tsx';

// A backup being made, or a restored one's files coming, while the app is used (see BackupState.job); it can be
// stopped here.
export const BackupJob = () => {
  const t = useT();
  const job = useAppSelector(state => state.backup.job);

  if (!job) {
    return null;
  }

  const label = t(job.kind === JobKind.Making ? 'backup.making' : 'restore.files');
  const percent = job.total ? Math.round(Math.min(1, job.done / job.total) * 100) : 0;

  return (
    <BackgroundBar
      text={`${label} · ${percent}%`}
      label={label}
      done={job.done}
      total={job.total}
      onCancel={backupRun.cancel}
    />
  );
};
