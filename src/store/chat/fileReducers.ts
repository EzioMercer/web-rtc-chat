import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { wasOffered } from '../../core/chat/wasOffered.ts';
import {
  type ChatState,
  type FileError,
  type FileMessage,
  FileStatus,
  type Frame,
  MessageAuthor,
  MessageKind,
} from '../../core/chat/types.ts';
import type { Speech } from '../../core/speech/types.ts';
import { changeFile } from './changeFile.ts';
import { chatIn } from './chatIn.ts';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import type { FileOfferSignal } from '../../core/webrtc/types.ts';
import { forgetPin } from './forgetPin.ts';
import { moveUnreadPast } from './moveUnreadPast.ts';
import { pushMessage } from './pushMessage.ts';
import { removeMessage } from './removeMessage.ts';
import { unlink } from './unlink.ts';
import { untrack } from './untrack.ts';
import type { Keyed } from './Keyed.ts';

// What a file is once its smaller copy is made.
type MadeFile = Pick<FileMessage, 'name' | 'size' | 'mime' | 'url' | 'frame'>;

// Files on their way, either way: added, sent or coming again, progress, done or failed.
export const fileReducers = {
  // Ours when chosen, theirs when offered (see FileOfferSignal): at the end, like a text.
  fileAdded: (state: ChatState, { payload }: PayloadAction<Keyed<{ file: Omit<FileMessage, 'kind'> }>>) => {
    pushMessage(chatIn(state, payload.key), { ...payload.file, kind: MessageKind.File });
  },
  // Theirs, offered but withdrawn before it arrived whole (see FileStopSignal): it goes as if it never came, without a
  // marker (sent again, it comes as new). Its replies become normal messages (see unlink).
  peerFileWithdrawn: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
    const chat = state[payload.key];
    const index = messageIndex(chat?.messages, payload.id);
    const file = chat?.messages[index];

    if (file?.kind !== MessageKind.File || file.from !== MessageAuthor.Peer
      || file.status === FileStatus.Done) {
      return;
    }

    unlink(chat.messages, file);
    forgetPin(chat, file.id);

    if (chat.unread.from === file.id) {
      moveUnreadPast(chat, index);
    }

    removeMessage(chat, index);
    untrack(chat, file.id);
  },
  // What is said in these files was written out on this device, or taken away (null).
  speechWritten: (
    state: ChatState,
    { payload: { files, speech } }: PayloadAction<{ files: { chat: string; id: string }[]; speech: Speech | null }>,
  ) => files.forEach(({ chat, id }) => {
    const file = messageById(state[chat]?.messages, id);

    if (file?.kind === MessageKind.File) {
      if (speech) {
        file.speech = speech;
      } else {
        delete file.speech;
      }
    }
  }),
  // Ours: how far its smaller copy is.
  fileMaking: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; percent: number }>>) => {
    const file = messageById(state[payload.key]?.messages, payload.id);

    if (file?.kind === MessageKind.File && file.making !== undefined) {
      file.making = payload.percent;
    }
  },
  // Ours: its smaller copy is made, and is the file from now on (or the chosen one is, if there is none).
  fileMade: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; made: MadeFile }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      Object.assign(file, payload.made);
      file.transferred = file.status === FileStatus.Done ? file.size : 0;
      delete file.making;
    });
  },
  // Theirs, offered again: it comes from the start (it broke before), or its smaller copy is made now. It is what this
  // offer says.
  fileOfferedAgain: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; offer: FileOfferSignal }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      const { name, size, mime, frame, making } = payload.offer;

      Object.assign(file, { name, size, mime, status: FileStatus.Transferring, transferred: 0 });
      delete file.error;
      delete file.packed;
      delete file.making;

      if (frame) {
        file.frame = frame;
      }

      if (making) {
        file.making = 0;
      }
    });
  },
  // Ours, offered to them: it is on its way, once it is its turn (see uploadTurn).
  fileOffered: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      file.status = FileStatus.Transferring;
      file.transferred = 0;
      file.queued = true;
      delete file.error;
      delete file.packed;
    });
  },
  // It goes from the start: ours at its turn or sent again, or theirs coming again after it broke.
  fileRestarted: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; packed?: number }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      file.status = FileStatus.Transferring;
      file.transferred = 0;
      delete file.queued;
      delete file.error;
      delete file.packed;

      if (payload.packed !== undefined) {
        file.packed = payload.packed;
      }
    });
  },
  // Ours: the connection broke during the transfer, so it goes again when one opens.
  fileWaiting: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      file.status = FileStatus.Waiting;
      file.transferred = 0;
      file.tried = true;
      delete file.queued;
    });
  },
  fileProgress: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; transferred: number }>>) => {
    const file = messageById(state[payload.key]?.messages, payload.id);

    if (file?.kind === MessageKind.File) {
      file.transferred = payload.transferred;
    }
  },
  // `url`: null for one of ours that is only saved (sent again after a reload): it opens from storage.
  fileCompleted: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; url: string | null }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      file.url = payload.url;
      file.transferred = file.size;
      file.status = FileStatus.Done;
      delete file.tried;
      delete file.withdraw;
    });
  },
  // A picture's or video's own size as it was read when shown, which wins over the one sent with it: one saved or sent
  // without a size has it from now on.
  frameSeen: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; frame: Frame }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      file.frame = payload.frame;
    });
  },
  // Ours: it won't come, so they are told to take it away, if they were offered it (see FileMessage.withdraw).
  fileFailed: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; error?: FileError }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      if (file.from === MessageAuthor.Me && wasOffered(file)) {
        file.withdraw = true;
      }

      file.status = FileStatus.Failed;
      file.error = payload.error;
      delete file.queued;
      delete file.making;
    });
  },
};
