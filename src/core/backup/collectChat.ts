import { type Chat, FileError, FileStatus, type Message, MessageKind } from '../chat/types.ts';
import { readSavedChat } from '../history/readSavedChat.ts';
import { toStored } from '../history/toStored.ts';
import type { StoredMessage } from '../history/types.ts';
import { LIST_PER_RECORD, MESSAGES_PER_PAGE } from './config.ts';
import { hasContent } from '../chat/hasContent.ts';
import { type JsonRecord, jsonRecord } from './jsonRecord.ts';
import type { numberContents } from './numberContents.ts';
import { RecordType } from './RecordType.ts';
import { slices } from './slices.ts';
import type { ChatChoice, FilesRecord, PageRecord, PinsRecord } from './types.ts';

// One chat of a backup: its messages in pages, its pins, and which content each file has (`contents`). A file whose
// content doesn't come with it says why. `loaded`: what the store has of the chat.
export const collectChat = async (
  { id: chat, media }: ChatChoice,
  { messages: loaded, pins }: Chat,
  contents: ReturnType<typeof numberContents>,
) => {
  const records: JsonRecord[] = [];
  const files: [string, number][] = [];
  let messages = 0;
  let mediaBytes = 0;

  const toBackup = (message: Message): StoredMessage => {
    const saved = toStored(message);
    const content = media && hasContent(message) ? contents.of(chat, message) : undefined;

    if (content !== undefined && message.kind === MessageKind.File) {
      files.push([message.id, content]);
      mediaBytes += message.size;

      return saved;
    }

    return saved.kind === MessageKind.File && saved.status === FileStatus.Done
      ? { ...saved, status: FileStatus.Failed, error: media ? FileError.MissingInBackup : FileError.LeftOut }
      : saved;
  };

  await readSavedChat(chat, loaded, async (page) => {
    messages += page.length;

    for (const part of slices(page.map(toBackup), MESSAGES_PER_PAGE)) {
      const record: PageRecord = { chat, messages: part };

      records.push(await jsonRecord(RecordType.Page, record, JSON.stringify(part).length));
    }
  });

  const { mine, shared } = pins;

  if (mine?.length || shared?.length) {
    const record: PinsRecord = { chat, ...(mine?.length ? { mine } : {}), ...(shared?.length ? { shared } : {}) };

    records.push(await jsonRecord(RecordType.Pins, record));
  }

  for (const part of slices(files, LIST_PER_RECORD)) {
    const record: FilesRecord = { chat, files: part };

    records.push(await jsonRecord(RecordType.Files, record));
  }

  return { records, size: { messages, media, mediaBytes } };
};
