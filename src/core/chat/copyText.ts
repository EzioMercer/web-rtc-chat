import type { Format } from '../format/types.ts';
import { stampWithZone } from '../format/stampWithZone.ts';
import type { Translate } from '../i18n/types.ts';
import { googleMapsUrl } from '../location/googleMapsUrl.ts';
import { spokenOf } from './spokenOf.ts';
import { textOf } from './textOf.ts';
import { type Message, MessageAuthor, MessageKind, NoteType } from './types.ts';

// What each side is called in the copied text.
type Names = {
  me: string;
  them: string;
};

// What a message holds that isn't words, in brackets, so it can't be taken for something written.
const contentLine = (t: Translate, format: Format, message: Message): string | null => {
  switch (message.kind) {
    case MessageKind.Location: {
      const url = googleMapsUrl(message);

      return `[${t(message.liveUntil === undefined ? 'copy.location' : 'copy.liveLocation', { url })}]`;
    }
    case MessageKind.File: {
      if (message.note) {
        const duration = format.duration(message.note.duration);

        return `[${t(message.note.type === NoteType.Voice ? 'copy.voice' : 'copy.roundVideo', { duration })}]`;
      }

      const values = { name: message.name, size: format.bytes(message.size) };

      if (message.mime.startsWith('image/')) {
        return `[${t('copy.photo', values)}]`;
      }

      return `[${t(message.mime.startsWith('video/') ? 'copy.video' : 'copy.file', values)}]`;
    }
    default:
      return null;
  }
};

// Messages as plain text that reads well pasted anywhere (Notepad, an email): each one's time with its difference to
// UTC and who wrote it on a line, then what it holds, with what is said in it if
// that is written out here, an empty line between them. The app's own notes are left out;
// replies and the forwarded mark aren't written.
export const copyText = (messages: Message[], names: Names, t: Translate, format: Format): string => messages
  .filter(message => message.from !== MessageAuthor.System && message.kind !== MessageKind.Deleted)
  .map((message) => {
    const who = message.from === MessageAuthor.Me ? names.me : names.them;
    const lines = [
      `[${stampWithZone(message.at)}] ${who}:`,
      contentLine(t, format, message),
      textOf(message),
      spokenOf(message)?.text,
    ];

    return lines.filter(line => line !== null && line !== undefined && line !== '').join('\n');
  })
  .join('\n\n');
