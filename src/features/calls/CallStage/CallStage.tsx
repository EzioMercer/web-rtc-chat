import { useId, useRef, useState, type CSSProperties } from 'react';
import { cx } from '../../../utils/cx.ts';
import { MediaVideo } from '../../../ui/MediaVideo/MediaVideo.tsx';
import styles from './CallStage.module.css';
import { pipSize } from '../pipSize.ts';
import { useBoxSize } from '../../../hooks/useBoxSize.ts';
import { usePip } from '../usePip.ts';
import { useT } from '../../../hooks/useT.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';

type Props = {
  remoteStream: MediaStream | null;
  remoteVersion: number;
  // Their video is on (camera or screen).
  showRemote: boolean;
  localStream: MediaStream | null;
  // Changes when our camera's track in `localStream` is replaced (another camera).
  localVersion: number;
  showLocal: boolean;
  // Our camera is shown mirrored, like a mirror; a shared screen isn't.
  mirrorLocal: boolean;
  // Keep the small picture above this many px at the bottom (the floating buttons in full screen).
  bottomInset: number;
};

// Their video big and ours small (tap the small one to swap). Both <video> elements stay in place and only change size,
// so neither picture stops while they swap. Their voice isn't here: see CallSound.
export const CallStage = (props: Props) => {
  const t = useT();
  const { remoteStream, remoteVersion, showRemote, localStream, localVersion, showLocal, mirrorLocal } = props;
  const { bottomInset } = props;
  const [swapped, setSwapped] = useState(false);
  const [shapes, setShapes] = useState({ remote: 16 / 9, local: 4 / 3 });
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useBoxSize(stageRef);
  const remoteRef = useRef<HTMLDivElement>(null);
  const localRef = useRef<HTMLDivElement>(null);
  const keysId = useId();
  // Swapping needs both pictures.
  const canSwap = showRemote && showLocal;
  const localBig = swapped && canSwap;

  // By keyboard, the focus stays on the small one, which is the other one now.
  const swap = () => {
    if (!canSwap) {
      return;
    }

    setSwapped(!localBig);

    if (document.activeElement === remoteRef.current || document.activeElement === localRef.current) {
      window.setTimeout(() => (localBig ? localRef : remoteRef).current?.focus());
    }
  };

  const pip = usePip({ onTap: swap, bottom: bottomInset });

  // The small picture keeps its video's own shape, so the whole frame is visible.
  const small = (shape: number): CSSProperties => ({ ...pip.style, ...pipSize(shape, stage) });

  const smallProps = {
    ...pip.handlers,
    'tabIndex': 0,
    'role': canSwap ? 'button' : 'group',
    'aria-label': t('call.small'),
    'aria-describedby': keysId,
    'title': t(canSwap ? 'call.dragSwap' : 'call.drag'),
  };

  return (
    <div ref={stageRef} className={styles.stage}>
      <Hidden id={keysId}>{t(canSwap ? 'call.keysSwap' : 'call.keysMove')}</Hidden>
      {/* There while their camera is off too: WebKit doesn't always start a new video on a stream already running. */}
      <div
        ref={remoteRef}
        hidden={!showRemote}
        className={cx(styles.frame, localBig ? styles.small : styles.big)}
        style={localBig ? small(shapes.remote) : undefined}
        {...(localBig ? smallProps : {})}
      >
        <MediaVideo
          stream={remoteStream}
          version={remoteVersion}
          className={styles.video}
          onShape={remote => setShapes(s => (s.remote === remote ? s : { ...s, remote }))}
        />
      </div>
      {showLocal && (
        <div
          ref={localRef}
          className={cx(styles.frame, localBig ? styles.big : styles.small)}
          style={localBig ? undefined : small(shapes.local)}
          {...(localBig ? {} : smallProps)}
        >
          <MediaVideo
            stream={localStream}
            version={localVersion}
            className={cx(styles.video, mirrorLocal && styles.mirror)}
            onShape={local => setShapes(s => (s.local === local ? s : { ...s, local }))}
          />
        </div>
      )}
    </div>
  );
};
