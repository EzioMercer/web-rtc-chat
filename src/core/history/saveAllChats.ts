import { type ChatState, type Message, FileStatus, MessageAuthor, MessageKind } from '../../store/chat/types.ts';
import { chatSnapshot } from './chatSnapshot.ts';
import { historySaver } from './historySaver.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';
import { saveFileBytes } from './saveFileBytes.ts';
import { saveUnread } from './saveUnread.ts';
import { writeMessages } from './writeMessages.ts';

// Saves these chats (of `state`) and their files from scratch, with their waiting lists (a temporary identity starts
// saving).
export const saveAllChats = async (chats: Record<string, Message[]>, state: ChatState) => {
  const snapshots = Object.fromEntries(Object.keys(chats).map(chat => [chat, chatSnapshot(state, chat)]));

  historySaver.reset();

  for (const [chat, messages] of Object.entries(chats)) {
    await historySaver.run(() => writeMessages(chat, { messages: [], waiting: [] }, snapshots[chat]));

    for (const message of messages) {
      const blob = memoryFiles.get(memoryFileKey(chat, message.id));

      // Ours still to be sent too, so they can go after a reload.
      if (message.kind === MessageKind.File && blob
        && (message.status === FileStatus.Done || message.from === MessageAuthor.Me)) {
        await saveFileBytes(chat, message.id, blob);
      }
    }
  }

  await saveUnread(state.unread);
  historySaver.loaded(snapshots);
};
