import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { PartBoundary } from '../../../ui/PartBoundary/PartBoundary.tsx';
import { CallKept } from '../../calls/CallKept/CallKept.tsx';
import { CallPanel } from '../../calls/CallPanel/CallPanel.tsx';
import { Composer, type ComposerHandle } from '../Composer/Composer.tsx';
import { MessageList } from '../MessageList/MessageList.tsx';
import { SelectionReply } from '../SelectionReply/SelectionReply.tsx';
import { PickBar } from '../PickBar/PickBar.tsx';
import { Later } from '../../../ui/Later/Later.tsx';
import { laterWindows } from '../../later/laterWindows.ts';
import styles from './Conversation.module.css';
import { CallStatus } from '../../../store/call/types.ts';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  convKey: string;
  connected: boolean;
  header: ReactNode;
  // Banners between the header and the messages.
  children?: ReactNode;
  // Shown instead of the composer when nothing can be sent (a blocked contact); files can't be dropped then.
  closed?: ReactNode;
};

const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files');

// One conversation: header, call, messages and the composer. Files can be dropped anywhere on it: the composer shows
// them before they go (see SendFilesDialog). Words selected in a message can be answered (see SelectionReply). While
// messages are selected (see MessageList), what can be done with them takes the header's place (see PickBar), and so
// does the search in it (see FindBar), which waits behind a selection and goes on after it, its arrows over the end of
// the messages. The pinned messages' bar goes right under the header, above the banners: the list draws it there (see
// PinBar). The call, the messages and the composer each fail on their own: messages that can't be drawn end neither a
// call nor the words being written.
export const Conversation = ({ convKey, connected, header, children, closed }: Props) => {
  const t = useT();
  const composer = useRef<ComposerHandle>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inCall = useAppSelector(state => state.call.key === convKey && state.call.status !== CallStatus.Idle);
  const picking = useAppSelector(state => state.ui.picking?.key === convKey);
  const finding = useAppSelector(state => state.ui.finding === convKey);
  const [dragging, setDragging] = useState(false);
  const [pinSlot, setPinSlot] = useState<HTMLDivElement | null>(null);
  const [arrowSlot, setArrowSlot] = useState<HTMLDivElement | null>(null);

  const dragOver = (e: DragEvent) => {
    // A contact's files wait while offline (see sendFiles); the manual connection can't come back.
    if (!closed && (connected || convKey !== MANUAL_KEY) && hasFiles(e)) {
      e.preventDefault();
      setDragging(true);
    }
  };

  const dragLeave = (e: DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setDragging(false);
    }
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    composer.current?.attach(Array.from(e.dataTransfer.files));
  };

  return (
    <section className={styles.conversation} onDragOver={dragOver} onDragLeave={dragLeave} onDrop={drop}>
      {picking && <PickBar convKey={convKey} />}
      {finding && (
        <PartBoundary keep={header}>
          <Later file={laterWindows} wait={!picking && header}>
            {({ FindBar }) => <FindBar convKey={convKey} hidden={picking} arrowSlot={arrowSlot} />}
          </Later>
        </PartBoundary>
      )}
      {!picking && !finding && header}
      <div ref={setPinSlot} />
      {children}
      {inCall && <PartBoundary keep={<CallKept />}><CallPanel /></PartBoundary>}
      <PartBoundary className={styles.failed}>
        <MessageList convKey={convKey} listRef={listRef} pinSlot={pinSlot} />
      </PartBoundary>
      <div ref={setArrowSlot} className={styles.arrowSlot} />
      {!closed && !picking && <SelectionReply convKey={convKey} listRef={listRef} />}
      {closed ?? (
        <PartBoundary><Composer ref={composer} convKey={convKey} connected={connected} /></PartBoundary>
      )}
      {dragging && <div className={styles.dropZone}>{t('chat.drop')}</div>}
    </section>
  );
};
