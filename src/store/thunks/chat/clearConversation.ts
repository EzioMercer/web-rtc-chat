import { chatOf } from '../../../core/chat/chatOf.ts';
import { memoryFiles } from '../../../core/history/memoryFiles.ts';
import { unfinished } from '../../../core/media/smaller/unfinished.ts';
import { awaitedFiles } from '../../../core/webrtc/awaitedFiles.ts';
import { fileTransfers } from '../../../core/webrtc/fileTransfers.ts';
import { conversationCleared, conversationEmptied } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { liveWatches } from '../../../core/location/liveWatches.ts';
import { stopLiveWatch } from '../location/stopLiveWatch.ts';
import { revokeFiles } from './revokeFiles.ts';

// Every message of chat `key` goes from this device: files going out or coming in stop, and their content goes from
// memory (the saved chat is deleted with it, see persistence). `keepTells`: our deletes for everyone not confirmed yet
// stay, to be sent (see conversationEmptied).
export const clearConversation = (key: string, keepTells = false): AppThunk => (dispatch, getState) => {
  // File ids are only unique within one chat (see memoryFileKey).
  const ofChat = (file: string) => file.startsWith(`${key}\n`);

  revokeFiles(chatOf(getState().chat, key).messages);
  // Our live locations in it stop following us.
  liveWatches.forEach((live, id) => live.key === key && stopLiveWatch(id));
  dispatch(keepTells ? conversationEmptied(key) : conversationCleared(key));
  awaitedFiles.delete(key);
  [...memoryFiles.keys()].filter(ofChat).forEach(file => memoryFiles.delete(file));
  // After it went: a transfer that stops marks only a file still there as failed.
  [...fileTransfers.entries()].filter(([file]) => ofChat(file)).forEach(([file, stop]) => {
    fileTransfers.delete(file);
    stop();
  });
  [...unfinished.entries()].filter(([file]) => ofChat(file)).forEach(([, stop]) => stop());
};
