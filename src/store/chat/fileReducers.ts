import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { type ChatState, type FileError, type FileMessage, FileStatus, MessageKind } from '../../core/chat/types.ts';
import { changeFile } from './changeFile.ts';
import { insertByTime } from './insertByTime.ts';
import type { Keyed } from './Keyed.ts';

// Files on their way, either way: added, sent or coming again, progress, done or failed.
export const fileReducers = {
  // Where its time belongs: ours at the end, theirs maybe earlier (it may have waited on their side), like a text.
  fileAdded: (state: ChatState, { payload }: PayloadAction<Keyed<{ file: Omit<FileMessage, 'kind'> }>>) => {
    insertByTime(state, payload.key, { ...payload.file, kind: MessageKind.File });
  },
  // It goes again from the start: ours sent again, or theirs coming again after it broke.
  fileRestarted: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; packed?: number }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      file.status = FileStatus.Transferring;
      file.transferred = 0;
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
    });
  },
  fileProgress: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; transferred: number }>>) => {
    const file = messageById(state.conversations[payload.key], payload.id);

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
    });
  },
  fileFailed: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; error?: FileError }>>) => {
    changeFile(state, payload.key, payload.id, (file) => {
      file.status = FileStatus.Failed;
      file.error = payload.error;
    });
  },
};
