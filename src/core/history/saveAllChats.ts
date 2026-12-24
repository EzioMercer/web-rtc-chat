import { newChat } from '../chat/newChat.ts';
import { type ChatState, FileStatus, MessageAuthor, MessageKind } from '../chat/types.ts';
import { historySaver } from './historySaver.ts';
import { memoryFileKey } from './memoryFileKey.ts';
import { memoryFiles } from './memoryFiles.ts';
import { saveFileBytes } from './saveFileBytes.ts';
import { writeMessages } from './writeMessages.ts';

// Saves these chats and their files from scratch (a temporary identity starts saving).
export const saveAllChats = async (chats: ChatState) => {
  historySaver.reset();

  for (const [key, chat] of Object.entries(chats)) {
    await historySaver.run(() => writeMessages(key, newChat(), new Map(), chat));

    for (const message of chat.messages) {
      const blob = memoryFiles.get(memoryFileKey(key, message.id));

      // Ours still to be sent too, so they can go after a reload.
      if (message.kind === MessageKind.File && blob
        && (message.status === FileStatus.Done || message.from === MessageAuthor.Me)) {
        await saveFileBytes(key, message.id, blob);
      }
    }
  }

  historySaver.loaded(chats);
};
