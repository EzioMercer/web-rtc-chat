import { nanoid } from '@reduxjs/toolkit';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { isCompressible } from '../../../core/compression/isCompressible.ts';
import { measureFrame } from '../../../core/media/measureFrame.ts';
import { canBeSmaller } from '../../../core/media/smaller/canBeSmaller.ts';
import { copyIfMade } from '../../../core/media/smaller/copyIfMade.ts';
import { dropSmaller } from '../../../core/media/smaller/dropSmaller.ts';
import { memoryFileKey } from '../../../core/history/memoryFileKey.ts';
import { memoryFiles } from '../../../core/history/memoryFiles.ts';
import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { overRelayLimit, RELAY_LIMIT_TEXT } from '../../../core/webrtc/overRelayLimit.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { addNotice, fileAdded } from '../../chat/chatSlice.ts';
import { type MediaNote, NoteType, MessageAuthor, FileStatus } from '../../../core/chat/types.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { checkRoute } from '../session/checkRoute.ts';
import type { Answer } from '../../../core/chat/Answer.ts';
import { takeReply } from './takeReply.ts';
import { isMessageText } from '../../../core/chat/isMessageText.ts';
import { finishSmaller } from './finishSmaller.ts';
import { uploadFile } from './uploadFile.ts';
import { stamp } from '../../../core/time/stamp.ts';

// What goes with the files: a voice or video message's note (then there is one file), or a caption for the first.
type Extra = {
  note?: MediaNote;
  caption?: string;
};

// Adds each file to the chat at once, in the order chosen, and sends them one or two at a time (see uploadFile). `note`
// marks a recorded voice or video message. Without a connection they wait and go when one opens, like texts (see
// sendPending); the manual connection can't come back, so there they are not sent. Through the TURN relay only small
// files go out; one that zipping may make small enough is added, and says so if it stays too big. A direct connection
// takes any size. The first one that goes answers the message chosen for a reply, if any (see takeReply), and carries
// the caption (each file is a message of its own). In Notes they are only added, done at once. Photos and videos go in
// a lower resolution unless the user chose otherwise (SettingsState.sendSmaller): one whose smaller copy isn't made yet
// (a video's never is) joins the chat at once too, and goes when it is (see finishSmaller).
export const sendFiles = (key: string, files: File[], { note, caption }: Extra = {}): AppThunk<Promise<void>> => async (
  dispatch,
  getState,
) => {
  const session = sessions.get(key);
  const open = session?.channel?.readyState === 'open';

  if (!open && key === MANUAL_KEY) {
    if (note) {
      const notice = note.type === NoteType.Voice ? 'notice.voiceNotConnected' : 'notice.videoNotConnected';

      dispatch(addNotice({ key, notice: { key: notice } }));
    }

    return;
  }

  let answer: Answer = dispatch(takeReply(key));
  const trimmed = caption?.trim();
  let text = !note && isMessageText(trimmed) ? trimmed : undefined;

  // Right after connecting, the path may not be known yet.
  if (open && session.route === null) {
    await dispatch(checkRoute(session));
  }

  // Measured all at once; then added one by one, so they keep their order.
  const frames = await Promise.all(files.map(file => (note ? undefined : measureFrame(file))));

  const smaller = !note && getState().settings.sendSmaller;

  if (!smaller) {
    files.forEach(dropSmaller);
  }

  // What each goes as: null for as it is, undefined while its smaller copy is still to be made.
  const copies = await Promise.all(files.map(file => (smaller && canBeSmaller(file) ? copyIfMade(file) : null)));

  files.forEach((chosen, i) => {
    const copy = copies[i];
    const isMade = copy !== undefined;
    const { name, size, mime, frame, content = chosen } = copy
      ?? { name: chosen.name, size: chosen.size, mime: chosen.type, frame: frames[i] };

    if (open && isMade && overRelayLimit(session, size) && !isCompressible({ name, type: mime })) {
      const notice = note
        ? (note.type === NoteType.Voice ? 'notice.voiceTooBig' : 'notice.videoTooBig')
        : 'notice.fileTooBig';

      dispatch(addNotice({
        key,
        notice: { key: notice, values: { name, size: { bytes: size }, limit: RELAY_LIMIT_TEXT } },
      }));

      return;
    }

    const id = nanoid();
    const answers = answer;
    const carries = text;

    answer = {};
    text = undefined;

    if (isMade) {
      memoryFiles.set(memoryFileKey(key, id), content);
    }

    dispatch(fileAdded({
      key,
      file: {
        id,
        from: MessageAuthor.Me,
        name,
        size,
        mime,
        url: URL.createObjectURL(content),
        ...(key === NOTES_KEY
          ? { transferred: size, status: FileStatus.Done }
          : { transferred: 0, status: FileStatus.Waiting }),
        ...stamp(),
        ...(isMade ? {} : { making: 0 }),
        ...(note ? { note } : {}),
        ...(frame ? { frame } : {}),
        ...(carries === undefined ? {} : { caption: carries }),
        ...answers,
      },
    }));

    if (open) {
      void dispatch(uploadFile(key, id));
    }

    if (!isMade) {
      void dispatch(finishSmaller(key, id, chosen));
    }
  });

  if (!open && key !== NOTES_KEY) {
    void dispatch(connectContact(key));
  }
};
