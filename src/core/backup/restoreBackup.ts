import { b64ToBytes } from '../crypto/b64ToBytes.ts';
import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { bytesToHex } from '../crypto/bytesToHex.ts';
import { seal } from '../crypto/seal.ts';
import { sha256 } from '../crypto/sha256.ts';
import { FILE_CHUNK } from '../history/config.ts';
import { fileIndex } from '../history/fileIndex.ts';
import { fromStored } from '../history/fromStored.ts';
import { chatInfoData } from '../history/chatInfoData.ts';
import { keepPins } from '../history/keepPins.ts';
import { newContent } from '../history/newContent.ts';
import { isSaving } from '../history/isSaving.ts';
import { memoryFileKey } from '../history/memoryFileKey.ts';
import { memoryFiles } from '../history/memoryFiles.ts';
import type { StoredMessage } from '../history/types.ts';
import { contactKeys } from '../identity/contactKeys.ts';
import { contactsWrites } from '../identity/contactsWrites.ts';
import { importSigningKey } from '../identity/importSigningKey.ts';
import { STORAGE_KEYS } from '../identity/storageKeys.ts';
import type { ContactKey } from '../identity/types.ts';
import { vault } from '../identity/vault.ts';
import { data } from '../storage/data.ts';
import { type BlobRow, type Change, ChangeType, ValueName } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { type MapList, mapStore, type SavedPiece } from '../map/mapStore.ts';
import { kv } from '../storage/kv.ts';
import { setValue } from '../storage/setValue.ts';
import type { Contact } from '../contacts/types.ts';
import { EMPTY_PROFILE } from '../profile/config.ts';
import { parseProfile } from '../profile/parseProfile.ts';
import type { ProfileState } from '../profile/types.ts';
import { FileError, type Message, FileStatus, MessageKind, type Pins } from '../chat/types.ts';
import { NOTES_KEY } from '../chat/config.ts';
import { waitingOf } from '../chat/waitingOf.ts';
import { DAMAGED, MAX_RECORD_BYTES, MAX_UNZIPPED_BYTES } from './config.ts';
import { createRecordReader } from './createRecordReader.ts';
import { openBackup } from './openBackup.ts';
import { RecordType } from './RecordType.ts';
import type {
  BackupInfo,
  ContactRecord,
  ContentRecord,
  FileRecord,
  MapPieceRecord,
  MapRecord,
  PageRecord,
  PinsRecord,
} from './types.ts';
import { unzipBytes } from './unzipBytes.ts';
import { validContact } from './validContact.ts';
import { keepReachable } from './keepReachable.ts';
import { validMessages } from './validMessages.ts';
import { AppError } from '../i18n/AppError.ts';
import { now } from '../time/now.ts';

export type RestorePlan = {
  // Backup chats to restore. A contact on this device with the same id is replaced by the backup's, and so are Notes
  // (NOTES_KEY).
  include: Set<string>;
  // Restore files and voice/video messages too.
  media: boolean;
  // Contacts on this device to delete (their name clashed with one from the backup, and the backup's was kept).
  remove: Set<string>;
};

// A file being restored: its pieces arrive in Chunk records.
// A map piece's name or build longer than this is not from this app.
const MAX_TEXT = 256;

const concat = (parts: Uint8Array<ArrayBuffer>[], size: number) => {
  const out = new Uint8Array(size);
  let at = 0;

  parts.forEach((part) => {
    out.set(part, at);
    at += part.length;
  });

  return out;
};

// The saved map in a backup being restored: the device's list, and the pieces restored under new ids (written as
// they come, so a failed restore deletes them).
type RestoredMap = { device: MapList; build?: string; pieces: Record<string, SavedPiece>; ids: string[] };

// A content or map piece being restored: its pieces arrive in Chunk records.
type Incoming = {
  // The content's number in the backup, or the map piece.
  content: number | null;
  piece: MapPieceRecord | null;
  size: number;
  received: number;
  // Written to storage / kept in memory; neither when it is skipped.
  keep: boolean;
  // Its saved content's new id, and how many pieces it has.
  blob: string;
  count: number;
  pending: Uint8Array<ArrayBuffer>[];
  pendingBytes: number;
  next: number;
  // Each stored piece's SHA-256, for its fingerprint (see fileOps).
  digests: Uint8Array<ArrayBuffer>;
  parts: Uint8Array<ArrayBuffer>[];
};

// Cuts what arrived into storage pieces of FILE_CHUNK bytes (the backup's pieces may be another size).
const storePieces = async (file: Incoming, last: boolean) => {
  while (file.pendingBytes >= FILE_CHUNK || (last && file.pendingBytes > 0)) {
    const size = Math.min(FILE_CHUNK, file.pendingBytes);
    const piece = new Uint8Array(size);
    let filled = 0;

    while (filled < size) {
      const part = file.pending[0];
      const take = Math.min(part.length, size - filled);

      piece.set(part.subarray(0, take), filled);
      filled += take;
      file.pending[0] = part.subarray(take);

      if (!file.pending[0].length) {
        file.pending.shift();
      }
    }

    file.pendingBytes -= size;
    file.digests.set(await sha256(piece), file.next * 32);
    await fileStore.writePiece({ blob: file.blob, size: file.size, count: file.count }, file.next, piece);
    file.next += 1;
  }
};

// Puts the restored contacts into the list: same id replaces, new ones go at the end, `remove` goes away.
const mergeContacts = (current: Contact[], restored: Map<string, Contact>, remove: Set<string>) => {
  const merged = current.filter(contact => !remove.has(contact.id)).map((contact) => {
    const back = restored.get(contact.id);

    return back ? keepReachable(contact, back) : contact;
  });

  restored.forEach((contact) => {
    if (!merged.some(c => c.id === contact.id)) {
      merged.push(contact);
    }
  });

  return merged;
};

// A restored chat's own record: its waiting list, worked out from all its messages (see ChatState.waiting), and its
// pins, written with them. Nothing in it is unread.
const chatInfoOf = (chat: string, messages: StoredMessage[], pins: Pins | undefined, now: number): Change => ({
  type: ChangeType.SetChatInfo,
  chat,
  data: chatInfoData({
    waiting: waitingOf(messages, now),
    unread: undefined,
    pins: keepPins(pins, messages),
    telling: undefined,
  }),
});

// A restored chat's messages as rows, in order.
const rowsOf = (chat: string, messages: StoredMessage[]): Change => ({
  type: ChangeType.PutMessages,
  chat,
  rows: messages.map((message, i) => ({
    id: message.id,
    pos: i,
    at: Number.isFinite(message.at) ? Math.trunc(message.at) : 0,
    data: JSON.stringify(message),
  })),
});

// Restores the chosen chats from a backup (opened with readBackupPreview's `key`) into this identity: into storage,
// or into memory for a temporary one. The whole file is read and checked first (files' content is written meanwhile,
// under new ids nothing names yet); only then, in one write, the restored chats take the place of the old ones, so a
// damaged file or a closed tab changes nothing. The old chats' files no message uses any more go after it (see
// removeLostContent). Reports how many bytes of the file were read. Returns the new contact list, in memory the
// restored chats, and our profile from the backup.
export const restoreBackup = async (
  file: Blob,
  key: CryptoKey,
  plan: RestorePlan,
  current: { contacts: Contact[] },
  onProgress: (read: number) => void,
  signal: AbortSignal,
) => {
  const toStorage = isSaving();
  const { reader } = await openBackup(file);
  const records = createRecordReader(reader, key);
  const contacts = new Map<string, Contact>();
  const keys = new Map<string, ContactKey>();
  // Each chat being restored, a contact's or Notes, and its messages.
  const messages = new Map<string, StoredMessage[]>();
  // Each chat's pins, as the backup has them (checked against its messages at the end, see keepPins).
  const pinsOf = new Map<string, Pins>();
  const restoredFiles = new Set<string>();
  // The saved content of restored files, and which message each belongs to.
  const newBlobs: BlobRow[] = [];
  const attachments: Change[] = [];
  // Every content this restore wrote, kept or not (see removeBlobs).
  const written: string[] = [];
  // Restored files kept in memory (temporary identity), until the restore is complete.
  const blobs = new Map<string, Blob>();
  // Each content announced, by its number: where it went (a saved content's id, or in memory), if it was kept.
  const contents = new Map<number, { blob: string } | { memory: Blob } | null>();
  // The saved map, when the backup has it (only for a saving identity).
  let map: RestoredMap | null = null;
  let incoming: Incoming | null = null;
  let ended = false;
  // Our profile and whether contacts were told what we have seen, from the Info record.
  let profile: ProfileState = EMPTY_PROFILE;
  let tellSeen = true;

  // Deletes the content and map pieces this restore wrote (it failed or was stopped): nothing names them.
  const removeBlobs = async () => {
    const ids = [...written, ...(incoming?.content === null ? [] : [incoming?.blob ?? ''])].filter(Boolean);

    await fileStore.remove(ids).catch(() => undefined);

    if (map?.ids.length) {
      await data.write([{ type: ChangeType.DeleteMapPieces, ids: map.ids }]).catch(() => undefined);
    }
  };

  const finishMapPiece = async (done: Incoming, piece: MapPieceRecord) => {
    if (!done.keep || !map) {
      return;
    }

    const id = bytesToB64(randomBytes(12));

    map.ids.push(id);
    await data.write([{ type: ChangeType.PutMapPiece, id, bytes: concat(done.parts, done.size) }]);
    map.pieces[piece.name] = {
      id,
      build: piece.build,
      seen: piece.seen,
      size: piece.size,
      ...(piece.keep ? { keep: true } : {}),
    };
  };

  const finishIncoming = async () => {
    if (!incoming) {
      return;
    }

    const done: Incoming = incoming;

    incoming = null;

    if (done.received !== done.size) {
      throw new AppError(DAMAGED);
    }

    if (done.piece) {
      await finishMapPiece(done, done.piece);

      return;
    }

    const content = done.content as number;

    if (!done.keep) {
      contents.set(content, null);

      return;
    }

    if (!toStorage) {
      contents.set(content, { memory: new Blob(done.parts) });

      return;
    }

    written.push(done.blob);
    await storePieces(done, true);

    const hash = bytesToHex(await sha256(done.digests));
    // Content this device or this backup already has is kept once.
    const same = fileIndex.find(hash, done.size)
      ?? newBlobs.find(row => row.hash === hash && row.size === done.size);

    if (same) {
      await fileStore.remove([done.blob]);
    } else {
      newBlobs.push({ id: done.blob, size: done.size, count: done.count, hash });
    }

    contents.set(content, { blob: same?.id ?? done.blob });
  };

  const readContact = async (record: ContactRecord) => {
    if (!validContact(record.contact)) {
      throw new AppError(DAMAGED);
    }

    const { contact } = record;

    if (!plan.include.has(contact.id)) {
      return;
    }

    contacts.set(contact.id, contact);
    messages.set(contact.id, []);

    if (record.key && vault.vaultKey) {
      const pkcs8 = b64ToBytes(record.key);

      keys.set(contact.id, {
        publicKey: contact.myKey,
        signingKey: await importSigningKey(pkcs8),
        sealed: await seal(vault.vaultKey, pkcs8),
      });
      pkcs8.fill(0);
    }
  };

  const startIncoming = (size: number, keep: boolean, content: number | null, piece: MapPieceRecord | null) => {
    incoming = {
      content,
      piece,
      size,
      received: 0,
      keep,
      blob: newContent.id(),
      count: Math.ceil(size / FILE_CHUNK),
      pending: [],
      pendingBytes: 0,
      next: 0,
      digests: new Uint8Array(piece ? 0 : Math.ceil(size / FILE_CHUNK) * 32),
      parts: [],
    };
  };

  const startContent = (record: ContentRecord) => {
    const { id, size, chats } = record;

    if (!Number.isSafeInteger(id) || id < 0 || contents.has(id) || !Number.isSafeInteger(size) || size < 0
      || !Array.isArray(chats) || !chats.every(chat => typeof chat === 'string')) {
      throw new AppError(DAMAGED);
    }

    startIncoming(size, plan.media && chats.some(chat => messages.has(chat)), id, null);
  };

  // A file message of a restored chat takes its content, if it was kept.
  const readFile = (record: FileRecord) => {
    const { chat, id, content } = record;

    if (typeof chat !== 'string' || typeof id !== 'string' || !/^[\w.-]{1,70}$/.test(id) || !contents.has(content)) {
      throw new AppError(DAMAGED);
    }

    const kept = contents.get(content);

    if (!kept || !messages.has(chat)) {
      return;
    }

    if ('blob' in kept) {
      attachments.push({ type: ChangeType.Attach, attachment: { chat, message: id, blob: kept.blob } });
    } else {
      blobs.set(memoryFileKey(chat, id), kept.memory);
    }

    restoredFiles.add(memoryFileKey(chat, id));
  };

  const startMap = async (record: MapRecord) => {
    if (map || (record.build !== undefined && (typeof record.build !== 'string' || record.build.length > MAX_TEXT))) {
      throw new AppError(DAMAGED);
    }

    // A temporary identity keeps its map in memory: a restored one isn't put there.
    map = toStorage
      ? { device: structuredClone(await mapStore.list()), build: record.build, pieces: {}, ids: [] }
      : null;
  };

  const startMapPiece = (record: MapPieceRecord) => {
    const { name, build, seen, size, keep } = record;

    if (typeof name !== 'string' || !name || name.length > MAX_TEXT || typeof build !== 'string'
      || build.length > MAX_TEXT || !Number.isFinite(seen) || !Number.isSafeInteger(size) || size < 0
      || size > MAX_UNZIPPED_BYTES || (keep !== undefined && typeof keep !== 'boolean')) {
      throw new AppError(DAMAGED);
    }

    const mine = map?.device.pieces[name];

    // The newer of the two is kept.
    startIncoming(size, Boolean(map) && (!mine || mine.seen < seen), null, record);
  };

  const addPiece = async (piece: Uint8Array<ArrayBuffer>) => {
    if (!incoming) {
      throw new AppError(DAMAGED);
    }

    incoming.received += piece.length;

    if (incoming.received > incoming.size) {
      throw new AppError(DAMAGED);
    }

    if (!incoming.keep) {
      return;
    }

    if (toStorage && !incoming.piece) {
      incoming.pending.push(piece);
      incoming.pendingBytes += piece.length;
      await storePieces(incoming, false);
    } else {
      incoming.parts.push(piece);
    }
  };

  try {
    while (!ended) {
      const { type, plain } = await records.next();

      signal.throwIfAborted();
      onProgress(reader.position());

      // The Info record comes first, and only there.
      if ((records.count() === 1) !== (type === RecordType.Info)) {
        throw new AppError(DAMAGED);
      }

      if (type !== RecordType.Chunk && type !== RecordType.ZippedChunk) {
        await finishIncoming();
      }

      switch (type) {
        case RecordType.Info: {
          const info = await records.json<Partial<BackupInfo>>(plain);

          profile = parseProfile(info.profile);
          tellSeen = info.tellSeen !== false;

          if (info.notes && plan.include.has(NOTES_KEY)) {
            messages.set(NOTES_KEY, []);
          }

          break;
        }
        case RecordType.Contact:
          await readContact(await records.json<ContactRecord>(plain));
          break;
        case RecordType.Content:
          startContent(await records.json<ContentRecord>(plain));
          break;
        case RecordType.File:
          readFile(await records.json<FileRecord>(plain));
          break;
        case RecordType.Map:
          await startMap(await records.json<MapRecord>(plain));
          break;
        case RecordType.MapPiece:
          startMapPiece(await records.json<MapPieceRecord>(plain));
          break;
        case RecordType.Chunk:
          await addPiece(plain);
          break;
        case RecordType.ZippedChunk:
          await addPiece(await unzipBytes(plain, MAX_RECORD_BYTES));
          break;
        case RecordType.Pins: {
          const record = await records.json<PinsRecord>(plain);

          if (messages.has(record.chat)) {
            pinsOf.set(record.chat, { mine: record.mine, shared: record.shared });
          }

          break;
        }
        case RecordType.Page: {
          const page = await records.json<PageRecord>(plain);

          messages.get(page.chat)?.push(...validMessages(page.messages));
          break;
        }
        case RecordType.End:
          // Nothing may follow the end.
          if (await reader.read(1)) {
            throw new AppError(DAMAGED);
          }

          ended = true;
          break;
        default:
          throw new AppError(DAMAGED);
      }
    }
  } catch (err) {
    reader.cancel();

    if (toStorage) {
      await removeBlobs();
    }

    throw err;
  }

  // Files whose content isn't in the backup (or wasn't chosen) say so.
  const chats = new Map([...messages].map(([chat, list]) => [chat, list.map((message) => {
    const missing = message.kind === MessageKind.File && message.status === FileStatus.Done
      && !restoredFiles.has(memoryFileKey(chat, message.id));

    return missing ? { ...message, status: FileStatus.Failed, error: FileError.LeftOut } : message;
  })]));

  // Commit: our keys, the contact list and the chats switch over together.
  const replaced = new Set([...messages.keys(), ...plan.remove]);
  const before = new Map([...replaced].map(id => [id, contactKeys.get(id)]));
  const merged = mergeContacts(current.contacts, contacts, plan.remove);

  // Files of the chats being replaced, still in memory, must not stand in for the restored ones.
  const dropMemoryFiles = () => [...memoryFiles.keys()]
    .filter(fileKey => replaced.has(fileKey.split('\n')[0]))
    .forEach(fileKey => memoryFiles.delete(fileKey));

  plan.remove.forEach(id => contactKeys.delete(id));
  contacts.forEach((_contact, id) => contactKeys.delete(id));
  keys.forEach((contactKey, id) => contactKeys.set(id, contactKey));

  if (!toStorage) {
    const conversations: Record<string, Message[]> = {};
    const waiting: Record<string, string[]> = {};
    const pins: Record<string, Pins> = {};

    dropMemoryFiles();
    chats.forEach((list, chat) => {
      const restored = list.map(fromStored);

      // Memory files get their type from their message.
      restored.forEach((message) => {
        const fileKey = memoryFileKey(chat, message.id);
        const blob = blobs.get(fileKey);

        if (message.kind === MessageKind.File && blob) {
          memoryFiles.set(fileKey, new Blob([blob], { type: message.mime }));
        }
      });

      if (restored.length) {
        conversations[chat] = restored;
      }

      const ids = waitingOf(restored, now());
      const kept = keepPins(pinsOf.get(chat), list);

      if (ids.length) {
        waiting[chat] = ids;
      }

      if (kept) {
        pins[chat] = kept;
      }
    });

    return { contacts: merged, conversations, waiting, pins, profile, tellSeen };
  }

  // Set while the file was read (TypeScript can't see that through the calls).
  const restoredMap = map as RestoredMap | null;
  const mapList: MapList | null = restoredMap && {
    pieces: { ...restoredMap.device.pieces, ...restoredMap.pieces },
    build: restoredMap.device.build ?? restoredMap.build,
  };

  try {
    await data.write([
      ...[...replaced].map((chat): Change => ({ type: ChangeType.DeleteChat, chat })),
      ...[...chats].flatMap(([chat, list]) => [rowsOf(chat, list), chatInfoOf(chat, list, pinsOf.get(chat), now())]),
      ...newBlobs.map((blob): Change => ({ type: ChangeType.PutBlob, blob })),
      ...attachments,
      ...contactsWrites(merged),
      // The device's map and the backup's, the newer of each piece; the ones replaced go when the map is next read.
      ...(mapList ? [setValue(ValueName.MapList, mapList)] : []),
    ]);

    // A new identity (restoring on the setup screen) becomes real only now.
    if (vault.meta) {
      await kv.set(STORAGE_KEYS.meta, vault.meta);
    }
  } catch (err) {
    before.forEach((contactKey, id) => (contactKey ? contactKeys.set(id, contactKey) : contactKeys.delete(id)));
    await removeBlobs();

    throw err;
  }

  newBlobs.forEach(({ id }) => newContent.settled(id));
  dropMemoryFiles();

  if (mapList) {
    mapStore.forget();
  }

  return { contacts: merged, conversations: {}, waiting: {}, pins: {}, profile, tellSeen };
};
