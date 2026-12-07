import {
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useRecording } from '../../recording/useRecording.ts';
import { sendFiles } from '../../../store/thunks/chat/sendFiles.ts';
import { sendMessage } from '../../../store/thunks/chat/sendMessage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { hasKeyboard } from '../../../utils/hasKeyboard.ts';
import { MAX_TEXT_CHARS } from '../../../core/chat/config.ts';
import { messageById } from '../../../core/chat/messageById.ts';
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
import { replyEnded } from '../../../store/ui/uiSlice.ts';
import { ReplyBar } from '../ReplyBar/ReplyBar.tsx';
import { usePeerName } from '../usePeerName.ts';
import { useT } from '../../../hooks/useT.ts';

type Props = {
  convKey: string;
  connected: boolean;
};

export const Composer = ({ convKey, connected }: Props) => {
  const dispatch = useAppDispatch();
  const t = useT();
  const [text, setText] = useState('');
  // The location window is open.
  const [locating, setLocating] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // The message our next one answers, while it can still be answered (it may be deleted meanwhile).
  const replyId = useAppSelector(state => state.ui.replying[convKey]);
  const answering = useAppSelector(state => (replyId === undefined
    ? undefined
    : messageById(state.chat.conversations[convKey], replyId)));
  const replyTo = canReply(answering) ? answering : undefined;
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
    if (replyId !== undefined) {
      inputRef.current?.focus();
    }
  }, [replyId]);

  // The box grows with the text, up to its max-height (then it scrolls).
  useLayoutEffect(() => {
    const box = inputRef.current;

    if (box) {
      box.style.height = 'auto';
      box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`;
    }
  }, [text]);

  const cancelReply = () => dispatch(replyEnded(convKey));

  const send = () => {
    if (dispatch(sendMessage(convKey, text))) {
      setText('');
    }
  };

  const keyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && replyTo) {
      e.preventDefault();
      cancelReply();
    }

    // With a real keyboard Enter sends and Shift+Enter starts a new line; on a phone's keyboard Enter is a new line
    // and the Send button sends, like other messengers. Not while a word is being composed (Chinese, Japanese…).
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && hasKeyboard()) {
      e.preventDefault();
      send();
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    send();
  };

  const pickFiles = (e: ChangeEvent<HTMLInputElement>) => {
    void dispatch(sendFiles(convKey, Array.from(e.target.files ?? [])));
    e.target.value = '';
  };

  // Pasting an image (e.g. a screenshot) sends it as a file.
  const paste = (e: ClipboardEvent) => {
    const files = Array.from(e.clipboardData.files);

    if (files.length) {
      e.preventDefault();
      void dispatch(sendFiles(convKey, files));
    }
  };

  return (
    <div className={styles.composer}>
      {replyTo && <ReplyBar message={replyTo} peerName={peerName} onCancel={cancelReply} />}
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
          {/* A textarea, not an input: it takes several lines, and Chrome on Android doesn't put its password, card
              and address bar over the keyboard for it. */}
          <textarea
            ref={inputRef}
            className={styles.input}
            rows={1}
            maxLength={MAX_TEXT_CHARS}
            value={text}
            placeholder={connected ? t('composer.placeholder') : offlineText}
            autoComplete="off"
            dir="auto"
            enterKeyHint={hasKeyboard() ? 'send' : 'enter'}
            autoFocus={hasKeyboard()}
            disabled={!canType}
            onChange={e => setText(e.target.value)}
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
      </form>
    </div>
  );
};
