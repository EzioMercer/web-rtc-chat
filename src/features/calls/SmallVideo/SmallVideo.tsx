import { useId, useRef, useState } from 'react';
import { smallVideoClosed } from '../../../store/call/callSlice.ts';
import { theirVideo } from '../../../store/call/theirVideo.ts';
import { CallStatus } from '../../../store/call/types.ts';
import { selectConversation } from '../../../store/thunks/chat/selectConversation.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { useRtl } from '../../../hooks/useRtl.ts';
import { useT } from '../../../hooks/useT.ts';
import { Hidden } from '../../../ui/Hidden/Hidden.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { MediaVideo } from '../../../ui/MediaVideo/MediaVideo.tsx';
import { pipSize } from '../pipSize.ts';
import { useBoxSize } from '../../../hooks/useBoxSize.ts';
import { useCallStreams } from '../useCallStreams.ts';
import { usePip } from '../usePip.ts';
import styles from './SmallVideo.module.css';

// Their video, small, over the list and the other chats while the call's own chat isn't open: drag it anywhere between
// the bars at the top and the bottom, tap it to go back to the call. Closed, only the bar says that there is a call
// (CallBanner), and after a while they needn't send their video (usePausedVideo). While the floating window is open,
// their video is there instead.
export const SmallVideo = () => {
  const dispatch = useAppDispatch();
  const t = useT();
  const rtl = useRtl();
  const call = useAppSelector(state => state.call);
  const { key, status, remoteStreamVersion, smallClosed, floating } = call;
  const selected = useAppSelector(state => state.ui.selected);
  const { remote } = useCallStreams(key, false);
  const [shape, setShape] = useState(16 / 9);
  const areaRef = useRef<HTMLDivElement>(null);
  const area = useBoxSize(areaRef);
  const keysId = useId();
  const pip = usePip({
    onTap: () => dispatch(selectConversation(key)),
    // Over the chat rather than the list, away from what is being written.
    start: { x: rtl ? 0 : 1, y: 0 },
  });
  const elsewhere = status === CallStatus.Active && key !== selected && !smallClosed && !floating;

  return (
    <div ref={areaRef} className={styles.area}>
      {elsewhere && (
        <section
          // Not left out while their camera is off: see CallStage.
          hidden={!theirVideo(call)}
          aria-label={t('call.small')}
          className={styles.box}
          style={{ ...pip.style, ...pipSize(shape, area) }}
          {...pip.box}
        >
          <Hidden id={keysId}>{t('call.keysMove')}</Hidden>
          <button
            className={styles.open}
            type="button"
            title={t('call.dragOpen')}
            aria-label={t('call.back')}
            aria-describedby={keysId}
            {...pip.handlers}
          >
            <MediaVideo stream={remote} version={remoteStreamVersion} className={styles.video} onShape={setShape} />
          </button>
          <button
            className={styles.close}
            type="button"
            title={t('call.closeSmall')}
            aria-label={t('call.closeSmall')}
            onClick={() => dispatch(smallVideoClosed())}
          >
            <Icon name="close" size={16} />
          </button>
        </section>
      )}
    </div>
  );
};
