import { useT } from '../../../hooks/useT.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { BackgroundBar } from '../../../ui/BackgroundBar/BackgroundBar.tsx';

// Saved files being copied to faster storage in the background (see moveSavedFiles). Every file opens meanwhile.
export const FilesMoving = () => {
  const t = useT();
  const moving = useAppSelector(state => state.app.filesMoving);

  return moving && (
    <BackgroundBar
      text={t('storage.movingFiles', { done: { bytes: moving.done }, total: { bytes: moving.total } })}
      label={t('storage.movingFilesBar')}
      done={moving.done}
      total={moving.total}
    />
  );
};
