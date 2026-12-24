import { FileError, FileStatus, MessageKind } from '../chat/types.ts';
import type { FileRef } from '../history/contentArrivals.ts';
import type { StoredMessage } from '../history/types.ts';
import type { BackupText } from './readText.ts';
import type { RestorePlan } from './RestorePlan.ts';

export type ChosenChats = {
  // Each chat to restore, a contact's or Notes, with its messages as they are saved.
  messages: Map<string, StoredMessage[]>;
  // The contents they need, by their numbers in the backup, each with the files that have it.
  contents: Map<number, FileRef[]>;
};

// What of a backup is restored: the chosen chats, and the contents of their files. A file whose content isn't in the
// backup, or wasn't chosen, says so.
export const chooseChats = ({ messages, files, contents }: BackupText, plan: RestorePlan): ChosenChats => {
  const chosen: ChosenChats = { messages: new Map(), contents: new Map() };

  messages.forEach((list, chat) => {
    if (!plan.include.has(chat)) {
      return;
    }

    chosen.messages.set(chat, list.map((message) => {
      if (message.kind !== MessageKind.File) {
        return message;
      }

      const number = plan.media ? files.get(chat)?.get(message.id) : undefined;

      if (number !== undefined && contents.get(number)?.size === message.size) {
        const users = chosen.contents.get(number) ?? [];

        users.push({ chat, id: message.id });
        chosen.contents.set(number, users);

        return message;
      }

      return message.status === FileStatus.Done
        ? { ...message, status: FileStatus.Failed, error: FileError.LeftOut }
        : message;
    }));
  });

  return chosen;
};
