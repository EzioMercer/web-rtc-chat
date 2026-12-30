import { NOTES_KEY } from '../chat/config.ts';
import type { Pins } from '../chat/types.ts';
import type { StoredMessage } from '../history/types.ts';
import { AppError } from '../i18n/AppError.ts';
import type { SpeechRow } from '../speech/types.ts';
import { DAMAGED } from './config.ts';
import type { RecordReader } from './createRecordReader.ts';
import { readContents } from './readContents.ts';
import { readHead } from './readHead.ts';
import { RecordType } from './RecordType.ts';
import type {
  BackupContent,
  BackupInfo,
  ContactRecord,
  ContentsRecord,
  EndRecord,
  FilesRecord,
  PageRecord,
  PinsRecord,
  SpeechRecord,
} from './types.ts';
import { validMessages } from './validMessages.ts';

export type BackupText = {
  info: BackupInfo;
  contacts: ContactRecord[];
  // Each chat of the backup (Notes too), its messages in order, its pins, and its files' contents by their numbers.
  messages: Map<string, StoredMessage[]>;
  pins: Map<string, Pins>;
  files: Map<string, Map<string, number>>;
  contents: Map<number, BackupContent>;
  // What is said in some of the contents.
  speech: Map<number, SpeechRow>;
};

const damaged = () => new AppError(DAMAGED);

// Reads the whole text part of a backup (see writeText), up to the mark that it is complete, and checks it: cut short,
// changed or out of order, it throws. `onRead` is told how far it got in the file.
export const readText = async (
  records: RecordReader,
  onRead: (position: number) => void,
  signal: AbortSignal,
): Promise<BackupText> => {
  const { info, contacts } = await readHead(records);
  const chats = [...(info.notes ? [NOTES_KEY] : []), ...contacts.map(({ contact }) => contact.id)];
  const messages = new Map<string, StoredMessage[]>(chats.map(chat => [chat, []]));
  const pins = new Map<string, Pins>();
  const list = readContents();

  // The chat a record is about, which must be one of the backup's.
  const known = (chat: string) => {
    if (!messages.has(chat)) {
      throw damaged();
    }

    return chat;
  };

  while (true) {
    const before = records.count();
    const record = await records.next();

    signal.throwIfAborted();
    onRead(records.position());

    switch (record.type) {
      case RecordType.Page: {
        const page = await record.json<PageRecord>();
        const ofChat = messages.get(known(page.chat));

        validMessages(page.messages).forEach(message => ofChat?.push(message));
        break;
      }
      case RecordType.Pins: {
        const { chat, mine, shared } = await record.json<PinsRecord>();

        pins.set(known(chat), { mine, shared });
        break;
      }
      case RecordType.Files: {
        const files = await record.json<FilesRecord>();

        known(files.chat);
        list.addFiles(files);
        break;
      }
      case RecordType.Contents:
        list.addContents(await record.json<ContentsRecord>());
        break;
      case RecordType.Speech:
        list.addSpeech(await record.json<SpeechRecord>());
        break;
      case RecordType.TextEnd:
        if ((await record.json<EndRecord>()).records !== before) {
          throw damaged();
        }

        list.check();

        return {
          info,
          contacts,
          messages,
          pins,
          files: list.files,
          contents: list.contents,
          speech: list.speech,
        };
      default:
        throw damaged();
    }
  }
};
