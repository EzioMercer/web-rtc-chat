import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { unseal } from '../crypto/unseal.ts';
import { isCompressible } from '../compression/isCompressible.ts';
import { MIN_FILE_SAVING } from '../compression/config.ts';
import { FILE_CHUNK } from '../history/config.ts';
import { readFileChunk } from '../history/readFileChunk.ts';
import { readChat } from '../history/readChat.ts';
import { toStored } from '../history/toStored.ts';
import { contactKeys } from '../identity/contactKeys.ts';
import { NOTES_KEY } from '../chat/config.ts';
import { vault } from '../identity/vault.ts';
import type { Contact } from '../contacts/types.ts';
import type { ProfileState } from '../profile/types.ts';
import { chatOf } from '../chat/chatOf.ts';
import { type ChatState, FileError, type FileMessage, FileStatus, MessageKind } from '../chat/types.ts';
import { mapStore } from '../map/mapStore.ts';
import { contentKey } from './contentKey.ts';
import type { ByteSink } from './ByteSink.ts';
import { MESSAGES_PER_PAGE } from './config.ts';
import type { ChatScan } from './scanChats.ts';
import { createBackupWriter } from './createBackupWriter.ts';
import { RecordType } from './RecordType.ts';
import type {
  BackupInfo,
  ChatChoice,
  ContactRecord,
  ContentRecord,
  FileRecord,
  MapPieceRecord,
  MapRecord,
  PageRecord,
  PinsRecord,
} from './types.ts';
import { zipBytes } from './zipBytes.ts';
import { shownName } from '../contacts/shownName.ts';
import { now } from '../time/now.ts';

export type BackupSource = {
  contacts: Contact[];
  // What the store has of each chat (its pins, and what is loaded of it: see readChat), and each chat read once (see
  // scanChats).
  loaded: ChatState;
  scans: Record<string, ChatScan>;
  // The chats to back up, in order, and whether with media.
  choices: ChatChoice[];
  // What our contacts see of us.
  profile: ProfileState;
  tellSeen: boolean;
  // The saved map goes in too.
  map?: boolean;
};

// A content to write once, and the chats that use it.
type Planned = { id: number; size: number; chats: Set<string>; written: boolean; missing: boolean };

const ourKey = async (id: string) => {
  const key = contactKeys.get(id);

  if (!key || !vault.vaultKey) {
    return null;
  }

  const pkcs8 = await unseal(vault.vaultKey, key.sealed);
  const b64 = bytesToB64(pkcs8);

  pkcs8.fill(0);

  return b64;
};

// Writes a backup of the chosen chats to `sink`: an Info record, every chosen contact (Notes have none, so the Info
// says they are there), then each chat's files (if chosen) and its messages, and the saved map if chosen. Each content
// goes once, before the first file that uses it, with the chats that use it; files go before their chat's messages so
// those can say when one was missing. Text and text-like files are zipped before encryption. Reports progress as bytes
// done of `backupWork`.
export const writeBackup = async (
  sink: ByteSink,
  password: string,
  source: BackupSource,
  onProgress: (done: number) => void,
  signal: AbortSignal,
) => {
  const writer = await createBackupWriter(sink, password);
  const people = source.choices.filter(({ id }) => source.contacts.some(contact => contact.id === id));
  const notes = source.choices.find(({ id }) => id === NOTES_KEY);
  const chosen = [...(notes ? [notes] : []), ...people];
  const map = source.map ? await mapStore.list() : null;
  const contents = new Map<string, Planned>();
  let done = 0;

  chosen.filter(({ media }) => media).forEach(({ id: chat }) => {
    (source.scans[chat]?.files ?? []).forEach((file) => {
      const key = contentKey(chat, file.id);
      const planned = contents.get(key)
        ?? { id: contents.size, size: file.size, chats: new Set(), written: false, missing: false };

      planned.chats.add(chat);
      contents.set(key, planned);
    });
  });

  // A content's pieces, zipped when it is text-like and that helps.
  const writeContent = async (chat: string, file: FileMessage, planned: Planned) => {
    const count = Math.ceil(file.size / FILE_CHUNK);
    let first: Uint8Array<ArrayBuffer>;

    planned.written = true;

    try {
      first = count ? await readFileChunk(chat, file.id, 0) : new Uint8Array();
    } catch {
      planned.missing = true;
      done += file.size;

      return;
    }

    const record: ContentRecord = { id: planned.id, size: file.size, chats: [...planned.chats] };
    const zip = isCompressible(new File([], file.name, { type: file.mime }));

    await writer.json(RecordType.Content, record);

    for (let n = 0; n < count; n += 1) {
      const piece = n === 0 ? first : await readFileChunk(chat, file.id, n);
      const zipped = zip ? await zipBytes(piece) : null;

      signal.throwIfAborted();

      if (zipped && zipped.length <= piece.length * (1 - MIN_FILE_SAVING)) {
        await writer.record(RecordType.ZippedChunk, zipped);
      } else {
        await writer.record(RecordType.Chunk, piece);
      }

      done += piece.length;
      onProgress(done);
    }
  };

  const inBackup = ({ id, media }: ChatChoice) => {
    const scan = source.scans[id];

    return {
      messages: scan?.count ?? 0,
      media,
      mediaBytes: media ? (scan?.files ?? []).reduce((total, file) => total + file.size, 0) : 0,
    };
  };

  const info: BackupInfo = {
    createdAt: now(),
    chats: people.map(choice => ({
      id: choice.id,
      name: shownName(source.contacts.find(contact => contact.id === choice.id) ?? { name: '' }),
      ...inBackup(choice),
    })),
    ...(notes ? { notes: inBackup(notes) } : {}),
    profile: source.profile,
    tellSeen: source.tellSeen,
    ...(map ? { map: Object.values(map.pieces).reduce((sum, piece) => sum + piece.size, 0) } : {}),
  };

  await writer.json(RecordType.Info, info);

  for (const { id } of people) {
    const contact = source.contacts.find(c => c.id === id) as Contact;
    const record: ContactRecord = { contact, key: await ourKey(id) };

    await writer.json(RecordType.Contact, record);
  }

  for (const { id: chat, media } of chosen) {
    const missing = new Set<string>();

    for (const file of media ? source.scans[chat]?.files ?? [] : []) {
      const planned = contents.get(contentKey(chat, file.id)) as Planned;

      signal.throwIfAborted();

      if (!planned.written) {
        await writeContent(chat, file, planned);
      }

      if (planned.missing) {
        missing.add(file.id);
      } else {
        const record: FileRecord = { chat, id: file.id, content: planned.id };

        await writer.json(RecordType.File, record);
      }
    }

    await readChat(chat, chatOf(source.loaded, chat).messages, async (messages) => {
      const stored = messages.map((message) => {
        const saved = toStored(message);

        if (saved.kind !== MessageKind.File || saved.status !== FileStatus.Done
          || (media && !missing.has(saved.id))) {
          return saved;
        }

        return { ...saved, status: FileStatus.Failed, error: media ? FileError.MissingInBackup : FileError.LeftOut };
      });

      for (let start = 0; start < stored.length; start += MESSAGES_PER_PAGE) {
        const page: PageRecord = { chat, messages: stored.slice(start, start + MESSAGES_PER_PAGE) };

        signal.throwIfAborted();
        await writer.json(RecordType.Page, page);
      }

      done += stored.length ? JSON.stringify(stored).length : 0;
      onProgress(done);
    });

    const { mine, shared } = chatOf(source.loaded, chat).pins;

    if (mine?.length || shared?.length) {
      const record: PinsRecord = { chat, ...(mine?.length ? { mine } : {}), ...(shared?.length ? { shared } : {}) };

      await writer.json(RecordType.Pins, record);
    }
  }

  if (map) {
    const record: MapRecord = map.build ? { build: map.build } : {};

    await writer.json(RecordType.Map, record);

    for (const [name, piece] of Object.entries(map.pieces)) {
      const bytes = await mapStore.saved(piece.id);

      signal.throwIfAborted();

      // A piece lost meanwhile is left out: the map downloads it again when needed.
      if (bytes) {
        const meta: MapPieceRecord = {
          name,
          build: piece.build,
          seen: piece.seen,
          size: bytes.length,
          ...(piece.keep ? { keep: true } : {}),
        };

        await writer.json(RecordType.MapPiece, meta);

        for (let at = 0; at < bytes.length; at += FILE_CHUNK) {
          await writer.record(RecordType.Chunk, bytes.slice(at, at + FILE_CHUNK));
        }
      }

      done += piece.size;
      onProgress(done);
    }
  }

  await writer.json(RecordType.End, { records: writer.count() });
  await sink.close();
};
