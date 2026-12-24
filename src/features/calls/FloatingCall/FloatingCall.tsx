import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { floatKind } from '../../../core/floating/floatKind.ts';
import { setFloatingVideo } from '../../../core/floating/setFloatingVideo.ts';
import { FloatKind } from '../../../core/floating/types.ts';
import { darkLook } from '../../../core/theme/darkLook.ts';
import { theirVideo } from '../../../store/call/theirVideo.ts';
import { CallStatus } from '../../../store/call/types.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { useMediaStream } from '../../../hooks/useMediaStream.ts';
import { useT } from '../../../hooks/useT.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { MediaVideo } from '../../../ui/MediaVideo/MediaVideo.tsx';
import { CamButton } from '../CamButton/CamButton.tsx';
import { HangUpButton } from '../HangUpButton/HangUpButton.tsx';
import { MicButton } from '../MicButton/MicButton.tsx';
import { useAutoFloat } from '../useAutoFloat.ts';
import { useCallStreams } from '../useCallStreams.ts';
import { useFloatingWindow } from '../useFloatingWindow.ts';
import styles from './FloatingCall.module.css';

// The call in a window over all other programs, drawn from here, so it stays open whichever chat is open. Where the
// browser floats only a <video>, that one waits here, unseen, for as long as the call.
export const FloatingCall = () => {
  const t = useT();
  const call = useAppSelector(state => state.call);
  const { key, status, remoteMic, remoteStreamVersion } = call;
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === key));
  const look = useAppSelector(state => state.theme.look);
  const { remote } = useCallStreams(key, false);
  const opened = useFloatingWindow();
  const videoRef = useRef<HTMLVideoElement>(null);
  const waits = status === CallStatus.Active && floatKind() === FloatKind.Video;

  useAutoFloat();
  useMediaStream(videoRef, waits ? remote : null, remoteStreamVersion);

  useEffect(() => {
    setFloatingVideo(waits ? videoRef.current : null);

    return () => setFloatingVideo(null);
  }, [waits]);

  if (waits) {
    return <video ref={videoRef} className={styles.waiting} autoPlay playsInline muted aria-hidden="true" />;
  }

  return opened && status === CallStatus.Active && createPortal(
    // Always dark, as the call is everywhere.
    <main aria-label={t('call.label')} data-theme={darkLook(look)} className={styles.call}>
      <div className={styles.picture}>
        {theirVideo(call)
          ? <MediaVideo stream={remote} version={remoteStreamVersion} className={styles.video} />
          : <Avatar picture={contact?.picture} size={72} />}
        {!remoteMic && (
          <span className={styles.badge}>
            <Icon name="micOff" size={14} />
            {t('call.peerMuted')}
          </span>
        )}
      </div>
      <div className={styles.controls}>
        <MicButton />
        <CamButton />
        <HangUpButton />
      </div>
    </main>,
    opened.document.body,
  );
};
