import { nanoid } from '@reduxjs/toolkit';
import { NOTES_KEY } from '../../../core/chat/config.ts';
import { shareContent } from '../../../core/history/shareContent.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { forwardedField } from '../../../core/chat/forwardedField.ts';
import { type FileMessage, FileStatus, MessageAuthor } from '../../../core/chat/types.ts';
import { stamp } from '../../../core/time/stamp.ts';
import { fileAdded } from '../../chat/chatSlice.ts';
import type { Forwarding } from '../../chat/Forwarding.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { uploadFile } from './uploadFile.ts';

// A file of chat `from` forwarded to chat `to`: a new file of ours there, at the end, with its caption, a voice or
// video message staying one. Its content isn't copied (see shareContent); it goes like a file just chosen (see
// sendFiles), now or when the connection opens; in Notes it is only added. Content that is gone meanwhile leaves
// nothing.
export const forwardFile = (from: string, file: FileMessage, to: string, forwarding: Forwarding): AppThunk<
  Promise<void>
> => async (dispatch) => {
  const id = nanoid();

  if (!await shareContent(from, file.id, to, id)) {
    return;
  }

  dispatch(fileAdded({
    key: to,
    file: {
      id,
      from: MessageAuthor.Me,
      name: file.name,
      size: file.size,
      mime: file.mime,
      // Opened from the content when shown (see useFileUrl).
      url: null,
      ...(to === NOTES_KEY
        ? { transferred: file.size, status: FileStatus.Done }
        : { transferred: 0, status: FileStatus.Waiting }),
      ...stamp(),
      ...(file.note ? { note: file.note } : {}),
      ...(file.frame ? { frame: file.frame } : {}),
      ...(file.caption === undefined ? {} : { caption: file.caption }),
      ...forwardedField(forwarding),
    },
  }));

  if (to === NOTES_KEY) {
    return;
  }

  if (sessions.get(to)?.channel?.readyState === 'open') {
    void dispatch(uploadFile(to, id));
  } else {
    void dispatch(connectContact(to));
  }
};
