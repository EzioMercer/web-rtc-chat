import {
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useRecording } from '../../recording/useRecording.ts';
import { sendFiles } from '../../../store/thunks/chat/sendFiles.ts';
import { sendMessage } from '../../../store/thunks/chat/sendMessage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { LocationDialog } from '../../location/LocationDialog/LocationDialog.tsx';
import { AttachMenu } from '../AttachMenu/AttachMenu.tsx';
import { RecordButton } from '../../recording/RecordButton/RecordButton.tsx';
import { RecordingBar } from '../../recording/RecordingBar/RecordingBar.tsx';
import { VideoNotePreview } from '../../recording/VideoNotePreview/VideoNotePreview.tsx';
import styles from './Composer.module.css';
import { CallStatus } from '../../../store/call/types.ts';
import { RecordPhase } from '../../recording/RecordPhase.ts';
import { canReply } from '../../../store/chat/canReply.ts';
import { draftChanged, replyEnded } from '../../../store/ui/uiSlice.ts';
import { ReplyBar } from '../ReplyBar/ReplyBar.tsx';
import { usePeerName } from '../usePeerName.ts';
import { useT } from '../../../hooks/useT.ts';
import { MessageBox } from '../MessageBox/MessageBox.tsx';
import { SendFilesDialog } from '../SendFilesDialog/SendFilesDialog.tsx';

// What the conversation asks of it: files dropped on the chat join those to send.
export type ComposerHandle = {
  attach: (files: File[]) => void;
};

type Props = {
  convKey: string;
  connected: boolean;
  ref?: Ref<ComposerHandle>;
};

export const Composer = ({ convKey, connected, ref }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  // The text being written, kept per chat in the store, so it waits there while another chat is open.
  const text = useAppSelector(state => state.ui.drafts[convKey] ?? '');

  const setText = (value: string) => dispatch(draftChanged({ key: convKey, text: value }));

  // The location window is open.
  const [locating, setLocating] = useState(false);
  // Files chosen, pasted or dropped, shown in the Send files window until they go. Meanwhile the text is their caption.
  const [picked, setPicked] = useState<File[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // The message our next one answers, while it can still be answered (it may be deleted meanwhile), and the words of it
  // chosen while they are still there (see takeReply).
  const replying = useAppSelector(state => state.ui.replying[convKey]);
  const answering = useAppSelector(state => (replying === undefined
    ? undefined
    : messageById(state.chat.conversations[convKey], replying.id)));
  const replyTo = canReply(answering) ? answering : undefined;
  const part = replyTo && replying?.part && fitsPart(textOf(replyTo), replying.part) ? replying.part : undefined;
  const peerName = usePeerName(convKey);
  // The microphone and camera are busy during a call.
  const inCall = useAppSelector(state => state.call.status !== CallStatus.Idle);
  const recording = useRecording(convKey);
  const { phase, recorder } = recording;
  // A contact's messages, files and recordings wait while offline and go out when the connection opens (see
  // sendPending); the manual connection can't come back, so there nothing waits.
  const canType = connected || convKey !== MANUAL_KEY;
  const offlineText = t(canType ? 'composer.offline' : 'composer.notConnected');
  // Like chat apps: the Send button while there's text, the record button otherwise.
  const showSend = text.trim() !== '' && phase === RecordPhase.Idle;

  // Choosing a message to answer puts the cursor here, ready to write (on a phone this opens its keyboard, as in
  // other messengers).
  useEffect(() => {
    if (replying !== undefined) {
      inputRef.current?.focus();
    }
  }, [replying]);

  const attach = (files: File[]) => {
    if (files.length) {
      setPicked(current => [...(current ?? []), ...files]);
    }
  };

  useImperativeHandle(ref, () => ({ attach }), []);

  const cancelReply = () => dispatch(replyEnded(convKey));

  const send = () => {
    if (dispatch(sendMessage(convKey, text))) {
      setText('');
    }
  };

  // The files go with the text as the caption of the first one; they can't while the manual connection is down.
  const sendPicked = () => {
    if (picked && canType) {
      void dispatch(sendFiles(convKey, picked, { caption: text }));
      setPicked(null);
      setText('');
    }
  };

  const unpick = (index: number) => {
    const rest = picked?.filter((_, i) => i !== index) ?? [];

    setPicked(rest.length ? rest : null);
  };

  const keyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && replyTo) {
      e.preventDefault();
      cancelReply();
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send();
  };

  const pickFiles = (e: ChangeEvent<HTMLInputElement>) => {
    attach(Array.from(e.target.files ?? []));
    e.target.value = '';
  };

  // Pasting an image (e.g. a screenshot) sends it as a file.
  const paste = (e: ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files);

    if (files.length) {
      e.preventDefault();
      attach(files);
    }
  };

  return (
    <div className={styles.composer}>
      {replyTo && <ReplyBar message={replyTo} part={part} peerName={peerName} onCancel={cancelReply} />}
      <form className={styles.row} onSubmit={submit}>
        <input ref={fileInputRef} type="file" multiple hidden onChange={pickFiles} />
        <div className={styles.field}>
          <AttachMenu
            disabled={!canType}
            items={[
              { icon: 'file', label: t('attach.files'), onPick: () => fileInputRef.current?.click() },
              { icon: 'pin', label: t('attach.location'), onPick: () => setLocating(true) },
            ]}
          />
          <MessageBox
            ref={inputRef}
            value={text}
            placeholder={connected ? t('composer.placeholder') : offlineText}
            disabled={!canType}
            onChange={setText}
            onSend={send}
            onPaste={paste}
            onKeyDown={keyDown}
          />
          {phase !== RecordPhase.Idle && (
            <RecordingBar phase={phase} recorder={recorder} slideX={recording.slide.x} onCancel={recording.cancel} />
          )}
        </div>
        {showSend
          ? (
              <button
                className={styles.send}
                type="submit"
                disabled={!canType}
                // Keep the focus (and the phone keyboard) in the message field, like messaging apps do. On mousedown,
                // not pointerdown: in Safari that would cancel the tap itself, and Send would do nothing.
                onMouseDown={e => e.preventDefault()}
              >
                {t('composer.send')}
              </button>
            )
          : (
              <RecordButton
                mode={recording.mode}
                phase={phase}
                recorder={recorder}
                slide={recording.slide}
                hint={recording.hint}
                disabled={phase === RecordPhase.Idle && (!canType || inCall)}
                handlers={recording.buttonProps}
              />
            )}
        {recorder?.video && <VideoNotePreview recorder={recorder} />}
        {locating && (
          <LocationDialog convKey={convKey} onClose={() => setLocating(false)} />
        )}
        {picked && (
          <SendFilesDialog
            files={picked}
            caption={text}
            canSend={canType}
            onCaption={setText}
            onRemove={unpick}
            onAdd={attach}
            onSend={sendPicked}
            onClose={() => setPicked(null)}
          />
        )}
      </form>
    </div>
  );
};
