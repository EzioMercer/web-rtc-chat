import { hangUp } from '../../../store/thunks/call/hangUp.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { useT } from '../../../hooks/useT.ts';
import { Button } from '../../../ui/Button/Button.tsx';
import { ButtonVariant } from '../../../ui/Button/ButtonVariant.ts';
import { MediaVideo } from '../../../ui/MediaVideo/MediaVideo.tsx';
import { useCallStreams } from '../useCallStreams.ts';
import styles from './CallKept.module.css';

// When the call's panel can't be drawn: the call itself goes on, so they are still heard, and it can be ended.
export const CallKept = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const { key, remoteStreamVersion } = useAppSelector(state => state.call);
  const { remote } = useCallStreams(key, false);

  return (
    <>
      <MediaVideo stream={remote} version={remoteStreamVersion} className={styles.sound} />
      <Button variant={ButtonVariant.Danger} onClick={() => dispatch(hangUp())}>{t('call.hangUp')}</Button>
    </>
  );
};
