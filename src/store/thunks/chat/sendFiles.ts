import { nanoid } from '@reduxjs/toolkit';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { packFile } from '../../../core/compression/packFile.ts';
import { measureFrame } from '../../../core/media/measureFrame.ts';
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
import { uploadFile } from './uploadFile.ts';
import type { TextRef } from '../../../core/i18n/types.ts';
import { stamp } from '../../../core/time/stamp.ts';

// What goes with the files: a voice or video message's note (then there is one file), or a caption for the first.
type Extra = {
  note?: MediaNote;
  caption?: string;
};

// Adds each file to the chat, in the order chosen, and sends it over its own data channel, in parallel (see
// uploadFile). `note` marks a recorded voice or video message. Without a connection they wait and go when one opens,
// like texts (see sendPending); the manual connection can't come back, so there they are not sent. Through the TURN
// relay only small files go out (counted zipped); a direct connection takes any size. The first one that goes
// answers the message chosen for a reply, if any (see takeReply), and carries the caption (each file is a message
// of its own). In Notes they are only added, done at once.
export const sendFiles = (key: string, files: File[], { note, caption }: Extra = {}): AppThunk<Promise<void>> => async (
  dispatch,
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

  // Zipped and measured all at once; then added one by one, so they keep their order.
  const [zipped, frames] = await Promise.all([
    Promise.all(files.map(file => (open ? packFile(file) : null))),
    Promise.all(files.map(file => (note ? undefined : measureFrame(file)))),
  ]);

  files.forEach((file, i) => {
    const packed = zipped[i];
    const frame = frames[i];
    // What actually travels.
    const wireSize = packed?.size ?? file.size;

    if (open && overRelayLimit(session, wireSize)) {
      const size: TextRef = packed
        ? { key: 'notice.sizeZipped', values: { size: { bytes: wireSize } } }
        : { key: 'common.text', values: { text: { bytes: file.size } } };
      const notice = note
        ? (note.type === NoteType.Voice ? 'notice.voiceTooBig' : 'notice.videoTooBig')
        : 'notice.fileTooBig';

      dispatch(addNotice({ key, notice: { key: notice, values: { name: file.name, size, limit: RELAY_LIMIT_TEXT } } }));

      return;
    }

    const id = nanoid();
    const answers = answer;
    const carries = text;

    answer = {};
    text = undefined;
    memoryFiles.set(memoryFileKey(key, id), file);
    dispatch(fileAdded({
      key,
      file: {
        id,
        from: MessageAuthor.Me,
        name: file.name,
        size: file.size,
        mime: file.type,
        url: URL.createObjectURL(file),
        ...(key === NOTES_KEY
          ? { transferred: file.size, status: FileStatus.Done }
          : { transferred: 0, status: FileStatus.Waiting }),
        ...stamp(),
        ...(note ? { note } : {}),
        ...(frame ? { frame } : {}),
        ...(carries === undefined ? {} : { caption: carries }),
        ...answers,
      },
    }));

    if (open) {
      void dispatch(uploadFile(key, id, { file, zipped: packed }));
    }
  });

  if (!open && key !== NOTES_KEY) {
    void dispatch(connectContact(key));
  }
};
