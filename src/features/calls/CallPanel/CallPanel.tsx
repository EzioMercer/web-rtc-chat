import { acceptCall } from '../../../store/thunks/call/acceptCall.ts';
import { declineCall } from '../../../store/thunks/call/declineCall.ts';
import { hangUp } from '../../../store/thunks/call/hangUp.ts';
import { switchCamera } from '../../../store/thunks/call/switchCamera.ts';
import { toggleCam } from '../../../store/thunks/call/toggleCam.ts';
import { toggleMic } from '../../../store/thunks/call/toggleMic.ts';
import { canShareScreen, toggleScreen } from '../../../store/thunks/call/toggleScreen.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { useEffect, useRef, useState } from 'react';
import { useCallStats } from '../useCallStats.ts';
import { useCameraCount } from '../useCameraCount.ts';
import { useEchoDetector } from '../useEchoDetector.ts';
import { useEchoGuard } from '../useEchoGuard.ts';
import { useFullScreen } from '../../../hooks/useFullScreen.ts';
import { echoGuardToggled } from '../../../store/call/callSlice.ts';
import { cx } from '../../../utils/cx.ts';
import { Avatar } from '../../../ui/Avatar/Avatar.tsx';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { IconButton } from '../../../ui/IconButton/IconButton.tsx';
import { CallStage } from '../CallStage/CallStage.tsx';
import { EchoPrompt } from '../EchoPrompt/EchoPrompt.tsx';
import styles from './CallPanel.module.css';
import { darkLook } from '../../../core/theme/darkLook.ts';
import { CallStatus, EchoPromptState } from '../../../store/call/types.ts';
import { IconButtonVariant } from '../../../ui/IconButton/IconButtonVariant.ts';
import { useT } from '../../../hooks/useT.ts';
import { useCallStreams } from '../useCallStreams.ts';

// Show a warning when this share of their audio is lost on the way.
const AUDIO_LOSS_WARNING = 0.03;

// In full screen, the buttons hide after this long; a tap on the video shows them again.
const CONTROLS_HIDE_MS = 3000;

// In full screen the buttons float over the bottom of the video; the small picture stays above them.
const FULL_BOTTOM_PX = 130;

// Mouse movement restarts the hide timer at most this often.
const MOVE_THROTTLE_MS = 300;

export const CallPanel = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const panelRef = useRef<HTMLElement>(null);
  const { full, toggleFull } = useFullScreen(panelRef);
  const call = useAppSelector(state => state.call);
  const { status, video, mic, cam, remoteMic, remoteCam, remoteStreamVersion, key } = call;
  const { screen, remoteScreen, echoGuard, echoPrompt, rearCamera, localStreamVersion } = call;
  const contact = useAppSelector(state => state.contacts.list.find(c => c.id === key));
  const look = useAppSelector(state => state.theme.look);
  const streams = useCallStreams(key, screen);
  const stats = useCallStats(key, status === CallStatus.Active);

  // Switching cameras is offered while ours is on and shown.
  const canSwitch = status === CallStatus.Active && cam && !screen;
  const cameras = useCameraCount(canSwitch);

  useEchoGuard(key, status === CallStatus.Active && echoGuard && mic);
  useEchoDetector(key, status === CallStatus.Active);

  const [controlsShown, setControlsShown] = useState(true);
  const hideTimer = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const movedAt = useRef(0);

  // Shows the buttons, and hides them again a little later (only full screen ever hides them). Any press on the
  // buttons, including the one that enters full screen, calls this. They stay while the keyboard is on one of them:
  // what has the focus must be seen.
  const showControls = () => {
    window.clearTimeout(hideTimer.current);
    setControlsShown(true);
    hideTimer.current = window.setTimeout(() => {
      if (!bottomRef.current?.querySelector(':focus-visible')) {
        setControlsShown(false);
      }
    }, CONTROLS_HIDE_MS);
  };

  useEffect(() => () => window.clearTimeout(hideTimer.current), []);

  if (status === CallStatus.Idle) {
    return null;
  }

  const active = status === CallStatus.Active;
  const showRemoteVideo = active && (remoteCam || remoteScreen);
  const showLocalVideo = screen || (cam && status !== CallStatus.Incoming);
  // An audio call grows into a video one while either side's camera or screen is shown.
  const videoStage = video || showRemoteVideo || showLocalVideo;
  const hidden = full && !controlsShown;
  const nothing = stats?.received === 0;
  const lossy = (stats?.audioLoss ?? 0) >= AUDIO_LOSS_WARNING;

  return (
    <section
      ref={panelRef}
      aria-label={t('call.label')}
      // Always dark: videos look best on it.
      data-theme={darkLook(look)}
      className={cx(styles.panel, full && styles.full, hidden && styles.noCursor)}
      // Any key shows the buttons (and what the focus is on) for a while; so does the focus coming in with Tab.
      onKeyDown={showControls}
      onFocus={showControls}
      // With a mouse, moving it shows the buttons (and the pointer) for a while.
      onPointerMove={(e) => {
        if (full && e.pointerType === 'mouse' && e.timeStamp - movedAt.current > MOVE_THROTTLE_MS) {
          movedAt.current = e.timeStamp;
          showControls();
        }
      }}
    >
      <div className={cx(styles.stage, !videoStage && styles.audioStage)}>
        {/* Mounted for the whole call: it also plays the peer's audio. */}
        {active && (
          <CallStage
            remoteStream={streams.remote}
            remoteVersion={remoteStreamVersion}
            showRemote={showRemoteVideo}
            localStream={streams.local}
            localVersion={localStreamVersion}
            showLocal={showLocalVideo}
            mirrorLocal={!screen && !rearCamera}
            bottomInset={full ? FULL_BOTTOM_PX : 10}
          />
        )}
        {!showRemoteVideo && (
          <div className={styles.placeholder}>
            <Avatar picture={contact?.picture} size={72} />
            {status === CallStatus.Incoming && <span>{t(video ? 'call.incomingVideo' : 'call.incomingAudio')}</span>}
            {status === CallStatus.Outgoing && <span>{t('call.calling')}</span>}
          </div>
        )}
        {active && !remoteMic && (
          <span className={styles.badge}>
            <Icon name="micOff" size={14} />
            {t('call.peerMuted')}
          </span>
        )}
        {screen && <span className={cx(styles.badge, styles.sharing)}>{t('call.sharing')}</span>}
        {/* In full screen, a tap on the video shows or hides the buttons (the small picture is above it). A mouse
            shows them by moving instead. */}
        {full && (
          <div
            className={styles.stageTap}
            onPointerUp={(e) => {
              if (e.pointerType === 'mouse') {
                return;
              }

              if (controlsShown) {
                window.clearTimeout(hideTimer.current);
                setControlsShown(false);
              } else {
                showControls();
              }
            }}
          />
        )}
      </div>

      <div
        ref={bottomRef}
        className={cx(styles.bottom, hidden && styles.bottomHidden)}
        onPointerDown={showControls}
        // Tab went on past them: they hide again.
        onBlur={showControls}
      >
        {stats && (
          <span className={cx(styles.stats, (nothing || lossy) && styles.statsBad)}>
            <Hidden>{t('call.traffic')}</Hidden>
            {' '}
            {t('call.stats', { sent: { bytes: stats.sent }, received: { bytes: stats.received } })}
            {nothing && stats.sent > 0 && ` · ${t('call.nothingArriving')}`}
            {lossy && ` · ${t('call.audioLost', { percent: Math.round(stats.audioLoss * 100) })}`}
          </span>
        )}
        <div className={styles.controls}>
          {status === CallStatus.Incoming
            ? (
                <>
                  <IconButton
                    icon="hangUp"
                    label={t('call.decline')}
                    caption={t('call.caption.decline')}
                    variant={IconButtonVariant.Danger}
                    onClick={() => dispatch(declineCall())}
                  />
                  {video && (
                    <IconButton
                      icon="phone"
                      label={t('call.acceptAudio')}
                      caption={t('call.caption.audioOnly')}
                      variant={IconButtonVariant.Success}
                      onClick={() => dispatch(acceptCall(true))}
                    />
                  )}
                  <IconButton
                    icon={video ? 'video' : 'phone'}
                    label={t('call.accept')}
                    caption={t('call.caption.accept')}
                    variant={IconButtonVariant.Success}
                    onClick={() => dispatch(acceptCall())}
                  />
                </>
              )
            : (
                <>
                  <IconButton
                    icon={mic ? 'mic' : 'micOff'}
                    label={t(mic ? 'call.mute' : 'call.unmute')}
                    caption={t('call.caption.mute')}
                    variant={mic ? IconButtonVariant.Neutral : IconButtonVariant.Off}
                    onClick={() => dispatch(toggleMic())}
                  />
                  <IconButton
                    icon="echo"
                    label={t(echoGuard ? 'call.echoOff' : 'call.echoOn')}
                    caption={t('call.caption.echo')}
                    variant={echoGuard ? IconButtonVariant.Success : IconButtonVariant.Neutral}
                    onClick={() => dispatch(echoGuardToggled())}
                  />
                  {/* In an audio call, or a video call answered with audio only, it turns our camera on once
                      the call is answered. */}
                  {(video || active) && (
                    <IconButton
                      icon={cam ? 'video' : 'videoOff'}
                      label={t(cam ? 'call.camOff' : 'call.camOn')}
                      caption={t('call.caption.camera')}
                      variant={cam ? IconButtonVariant.Neutral : IconButtonVariant.Off}
                      onClick={() => dispatch(toggleCam())}
                    />
                  )}
                  {canSwitch && cameras > 1 && (
                    <IconButton
                      icon="switchCamera"
                      label={t('call.switchCamera')}
                      caption={t('call.caption.flip')}
                      variant={IconButtonVariant.Neutral}
                      onClick={() => void dispatch(switchCamera())}
                    />
                  )}
                  {canShareScreen() && (
                    <IconButton
                      icon="screen"
                      label={t(screen ? 'call.stopScreen' : 'call.shareScreen')}
                      caption={t('call.caption.screen')}
                      variant={screen ? IconButtonVariant.Success : IconButtonVariant.Neutral}
                      onClick={() => void dispatch(toggleScreen())}
                    />
                  )}
                  {videoStage && (
                    <IconButton
                      icon={full ? 'minimize' : 'maximize'}
                      label={t(full ? 'call.exitFull' : 'call.full')}
                      caption={t('call.caption.full')}
                      variant={IconButtonVariant.Neutral}
                      onClick={toggleFull}
                    />
                  )}
                  <IconButton
                    icon="hangUp"
                    label={t('call.hangUp')}
                    caption={t('call.caption.end')}
                    variant={IconButtonVariant.Danger}
                    onClick={() => dispatch(hangUp())}
                  />
                </>
              )}
        </div>
      </div>
      {/* Opens inside the full-screen element when in full screen (see Dialog). */}
      {echoPrompt === EchoPromptState.Open && <EchoPrompt />}
    </section>
  );
};
