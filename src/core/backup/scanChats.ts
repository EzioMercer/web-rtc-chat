import { chatOf } from '../chat/chatOf.ts';
import type { ChatState, FileMessage } from '../chat/types.ts';
import { readChat } from '../history/readChat.ts';
import { toStored } from '../history/toStored.ts';
import { hasContent } from '../chat/hasContent.ts';

// Text kept from the start of the chats, to see how well they zip.
const SAMPLE_CHARS = 256 * 1024;

// What a backup needs to know of a chat before writing it: how many messages, its files with content, and its text's
// size (as written: each message as saved, in JSON).
export type ChatScan = { count: number; files: FileMessage[]; text: number };

// Reads each of `chats` once, whole (see readChat; `loaded`: what the store has of them). `sample`: the start of
// their text.
export const scanChats = async (chats: string[], loaded: ChatState) => {
  const scans: Record<string, ChatScan> = {};
  let sample = '';

  for (const chat of chats) {
    const scan: ChatScan = { count: 0, files: [], text: 0 };

    await readChat(chat, chatOf(loaded, chat).messages, (messages) => {
      const text = JSON.stringify(messages.map(toStored));

      scan.count += messages.length;
      messages.filter(hasContent).forEach(message => scan.files.push(message));
      scan.text += messages.length ? text.length : 0;

      if (sample.length < SAMPLE_CHARS) {
        sample += text.slice(0, SAMPLE_CHARS - sample.length);
      }
    });
    scans[chat] = scan;
  }

  return { scans, sample };
};
