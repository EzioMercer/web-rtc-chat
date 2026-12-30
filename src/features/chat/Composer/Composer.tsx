import { chatOf } from '../../../core/chat/chatOf.ts';
import {
  type ChangeEvent,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useRecording } from '../../recording/useRecording.ts';
import { sendFiles } from '../../../store/thunks/chat/sendFiles.ts';
import { sendMessage } from '../../../store/thunks/chat/sendMessage.ts';
import { useAppDispatch } from '../../../store/useAppDispatch.ts';
import { useAppSelector } from '../../../store/useAppSelector.ts';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { fitsPart } from '../../../core/chat/fitsPart.ts';
import { messageById } from '../../../core/chat/messageById.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { dropSmaller } from '../../../core/media/smaller/dropSmaller.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { MenuButton } from '../../../ui/Menu/MenuButton.tsx';
import { RecordButton } from '../../recording/RecordButton/RecordButton.tsx';
import { RecordingBar } from '../../recording/RecordingBar/RecordingBar.tsx';
import { VideoNotePreview } from '../../recording/VideoNotePreview/VideoNotePreview.tsx';
import styles from './Composer.module.css';
import { cx } from '../../../utils/cx.ts';
import { CallStatus } from '../../../store/call/types.ts';
import { RecordPhase } from '../../recording/RecordPhase.ts';
import { canReply } from '../../../store/chat/canReply.ts';
import { draftChanged, editEnded, replyEnded } from '../../../store/ui/uiSlice.ts';
import { canEdit } from '../../../core/chat/canEdit.ts';
import { editMessage } from '../../../store/thunks/chat/editMessage.ts';
import { EditBar } from '../EditBar/EditBar.tsx';
import { Icon } from '../../../ui/Icon/Icon.tsx';
import { ReplyBar } from '../ReplyBar/ReplyBar.tsx';
import { usePeerName } from '../usePeerName.ts';
import { useT } from '../../../hooks/useT.ts';
import { MessageBox } from '../MessageBox/MessageBox.tsx';
import { SendFilesDialog } from '../SendFilesDialog/SendFilesDialog.tsx';
import { NoteType } from '../../../core/chat/types.ts';
import { announce } from '../../../ui/Hidden/announce.ts';
import { giveFocusBack } from '../../../utils/giveFocusBack.ts';
import { laterWindows } from '../../later/laterWindows.ts';
import { LaterWindow } from '../../../ui/LaterWindow/LaterWindow.tsx';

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
    : messageById(chatOf(state.chat, convKey).messages, replying.id)));
  const replyTo = canReply(answering) ? answering : undefined;
  const part = replyTo && replying?.part && fitsPart(replyTo, replying.part) ? replying.part : undefined;
  // One of our messages being edited (see Editing), while it still can be: its words are the box's text meanwhile.
  const editing = useAppSelector(state => state.ui.editing[convKey]);
  const editedMessage = useAppSelector(state => (editing === undefined
    ? undefined
    : messageById(chatOf(state.chat, convKey).messages, editing.id)));
  const edited = canEdit(editedMessage) && editedMessage ? editedMessage : undefined;
  const editedText = edited ? textOf(edited) : undefined;
  const peerName = usePeerName(convKey);
  // The microphone and camera are busy during a call.
  const inCall = useAppSelector(state => state.call.status !== CallStatus.Idle);
  const recording = useRecording(convKey);
  const { phase, recorder } = recording;
  const recordRef = useRef<HTMLButtonElement>(null);
  const locked = phase === RecordPhase.Locked;
  // A contact's messages, files and recordings wait while offline and go out when the connection opens (see
  // sendPending); the manual connection can't come back, so there nothing waits.
  const canType = connected || convKey !== MANUAL_KEY;
  const placeholder = t(convKey === NOTES_KEY
    ? 'notes.placeholder'
    : connected ? 'composer.placeholder' : canType ? 'composer.offline' : 'composer.notConnected');
  // Like chat apps: the Send button while there's text, the record button otherwise. While editing, ✓ (greyed out
  // without words: a text can't be emptied).
  const showSend = edited !== undefined || (text.trim() !== '' && phase === RecordPhase.Idle);

  // Choosing a message to answer puts the cursor here, ready to write (on a phone this opens its keyboard, as in
  // other messengers).
  useEffect(() => {
    if (replying !== undefined) {
      inputRef.current?.focus();
    }
  }, [replying]);

  // So does choosing one of ours to edit, with the cursor after its words.
  const editedId = edited?.id;

  useEffect(() => {
    const input = inputRef.current;

    if (editedId !== undefined && input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }, [editedId]);

  // Recording without holding: the focus goes to Send, as the paper clip or the text field it was on is covered now.
  // Afterwards it goes back to the field, unless Send turned back into the record button.
  const recordingStarted = useEffectEvent(() => {
    announce(t('record.started'));
    recordRef.current?.focus({ preventScroll: true });
  });

  const recordingEnded = useEffectEvent(() => {
    if (!recordRef.current) {
      giveFocusBack(inputRef.current);
    }
  });

  useEffect(() => {
    if (!locked) {
      return undefined;
    }

    recordingStarted();

    return () => recordingEnded();
  }, [locked]);

  // Files go with a new message: none while one is edited.
  const attach = (files: File[]) => {
    if (files.length && !edited) {
      setPicked(current => [...(current ?? []), ...files]);
    }
  };

  useImperativeHandle(ref, () => ({ attach }));

  const cancelReply = () => dispatch(replyEnded(convKey));

  const cancelEdit = () => dispatch(editEnded(convKey));

  // ✓ while editing: the new words are kept (nothing happens if they didn't change), and the box gets back what was
  // written before.
  const saveEdit = (message: { id: string }) => {
    if (text.trim() !== '') {
      void dispatch(editMessage(convKey, message.id, text));
      cancelEdit();
    }
  };

  const send = () => {
    if (edited) {
      saveEdit(edited);
    } else if (dispatch(sendMessage(convKey, text))) {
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
    picked?.filter((_, i) => i === index).forEach(dropSmaller);

    const rest = picked?.filter((_, i) => i !== index) ?? [];

    setPicked(rest.length ? rest : null);
  };

  const unpickAll = () => {
    picked?.forEach(dropSmaller);
    setPicked(null);
  };

  const keyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && edited) {
      e.preventDefault();
      cancelEdit();
    } else if (e.key === 'Escape' && replyTo) {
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

    if (files.length && !edited) {
      e.preventDefault();
      attach(files);
    }
  };

  return (
    <div className={styles.composer}>
      {edited && <EditBar text={editedText ?? ''} onCancel={cancelEdit} />}
      {!edited && replyTo && (
        <ReplyBar chat={convKey} message={replyTo} part={part} peerName={peerName} onCancel={cancelReply} />
      )}
      <form className={styles.row} onSubmit={submit}>
        <input ref={fileInputRef} type="file" multiple hidden onChange={pickFiles} />
        <div className={styles.field}>
          {/* Out of reach under the recording bar. */}
          <div className={styles.covered} inert={locked}>
            {!edited && (
              <MenuButton
                icon="paperclip"
                label={t('attach.label')}
                disabled={!canType}
                items={[
                  { icon: 'file', label: t('attach.files'), onPick: () => fileInputRef.current?.click() },
                  { icon: 'pin', label: t('attach.location'), onPick: () => setLocating(true) },
                  {
                    icon: 'mic',
                    label: t('quote.voice'),
                    disabled: inCall,
                    onPick: () => recording.start(NoteType.Voice),
                  },
                  {
                    icon: 'video',
                    label: t('quote.video'),
                    disabled: inCall,
                    onPick: () => recording.start(NoteType.Video),
                  },
                ]}
              />
            )}
            <MessageBox
              ref={inputRef}
              value={text}
              placeholder={placeholder}
              disabled={!canType}
              onChange={setText}
              onSend={send}
              onPaste={paste}
              onKeyDown={keyDown}
            />
          </div>
          {phase !== RecordPhase.Idle && (
            <RecordingBar phase={phase} recorder={recorder} slideX={recording.slide.x} onCancel={recording.cancel} />
          )}
        </div>
        {showSend
          ? (
              <button
                className={cx(styles.send, edited && styles.save)}
                type="submit"
                disabled={!canType || (edited && text.trim() === '')}
                aria-label={edited ? t('composer.saveEdit') : undefined}
                title={edited ? t('composer.saveEdit') : undefined}
                // Keep the focus (and the phone keyboard) in the message field, like messaging apps do. On mousedown,
                // not pointerdown: in Safari that would cancel the tap itself, and Send would do nothing.
                onMouseDown={e => e.preventDefault()}
              >
                {edited ? <Icon name="check" /> : t('composer.send')}
              </button>
            )
          : (
              <RecordButton
                ref={recordRef}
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
          <LaterWindow file={laterWindows} onClose={() => setLocating(false)}>
            {({ LocationDialog }) => <LocationDialog convKey={convKey} onClose={() => setLocating(false)} />}
          </LaterWindow>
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
            onClose={unpickAll}
          />
        )}
      </form>
    </div>
  );
};
