import { b64ToBytes } from '../crypto/b64ToBytes.ts';
import { bytesToB64 } from '../crypto/bytesToB64.ts';
import { randomBytes } from '../crypto/randomBytes.ts';
import { bytesToHex } from '../crypto/bytesToHex.ts';
import { seal } from '../crypto/seal.ts';
import { sha256 } from '../crypto/sha256.ts';
import { FILE_CHUNK } from '../history/config.ts';
import { fileIndex } from '../history/fileIndex.ts';
import { fromStored } from '../history/fromStored.ts';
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
import { isAbout } from '../profile/isAbout.ts';
import { isBirthday } from '../profile/isBirthday.ts';
import { isMood } from '../profile/isMood.ts';
import { isName } from '../profile/isName.ts';
import { isPhone } from '../profile/isPhone.ts';
import { isPicture } from '../profile/isPicture.ts';
import { data } from '../storage/data.ts';
import { type BlobRow, type Change, ChangeType, ValueName } from '../storage/engineTypes.ts';
import { fileStore } from '../storage/fileStore.ts';
import { kv } from '../storage/kv.ts';
import { setValue } from '../storage/setValue.ts';
import type { Contact } from '../../store/contacts/types.ts';
import { EMPTY_PROFILE } from '../../store/profile/profileSlice.ts';
import type { ProfileState } from '../../store/profile/types.ts';
import { FileError, type Message, FileStatus, MessageKind, type Unread } from '../../store/chat/types.ts';
import { DAMAGED, MAX_RECORD_BYTES } from './config.ts';
import { createRecordReader } from './createRecordReader.ts';
import { openBackup } from './openBackup.ts';
import { RecordType } from './RecordType.ts';
import type { BackupInfo, ContactRecord, FileRecord, PageRecord } from './types.ts';
import { unzipBytes } from './unzipBytes.ts';
import { validContact } from './validContact.ts';
import { validMessages } from './validMessages.ts';
import { AppError } from '../i18n/AppError.ts';

export type RestorePlan = {
  // Backup chats to restore. A contact on this device with the same id is replaced by the backup's.
  include: Set<string>;
  // Restore files and voice/video messages too.
  media: boolean;
  // Contacts on this device to delete (their name clashed with one from the backup, and the backup's was kept).
  remove: Set<string>;
};

// A file being restored: its pieces arrive in Chunk records.
type Incoming = {
  chat: string;
  id: string;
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
  const merged = current.filter(contact => !remove.has(contact.id)).map(contact => restored.get(contact.id) ?? contact);

  restored.forEach((contact) => {
    if (!merged.some(c => c.id === contact.id)) {
      merged.push(contact);
    }
  });

  return merged;
};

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
// damaged file or a closed tab changes nothing. The old chats' files no message uses any more go when the saved
// chats are loaded again (see loadHistory). Reports how many
// bytes of the file were read. Returns the new contact list, in memory the restored chats, and our profile from
// the backup.
export const restoreBackup = async (
  file: Blob,
  key: CryptoKey,
  plan: RestorePlan,
  current: { contacts: Contact[]; unread: Record<string, Unread> },
  onProgress: (read: number) => void,
  signal: AbortSignal,
) => {
  const toStorage = isSaving();
  const { reader } = await openBackup(file);
  const records = createRecordReader(reader, key);
  const contacts = new Map<string, Contact>();
  const keys = new Map<string, ContactKey>();
  const messages = new Map<string, StoredMessage[]>();
  const restoredFiles = new Set<string>();
  // The saved content of restored files, and which message each belongs to.
  const newBlobs: BlobRow[] = [];
  const attachments: Change[] = [];
  // Every content this restore wrote, kept or not (see removeBlobs).
  const written: string[] = [];
  // Restored files kept in memory (temporary identity), until the restore is complete.
  const blobs = new Map<string, Blob>();
  let incoming: Incoming | null = null;
  let ended = false;
  // Our profile, from the Info record.
  let profile: ProfileState = EMPTY_PROFILE;

  // Deletes the content this restore wrote (it failed or was stopped): nothing names it.
  const removeBlobs = async () => {
    const ids = [...written, ...(incoming ? [incoming.blob] : [])];

    await fileStore.remove(ids).catch(() => undefined);
  };

  const finishFile = async () => {
    if (!incoming) {
      return;
    }

    const done: Incoming = incoming;

    incoming = null;

    if (done.received !== done.size) {
      throw new AppError(DAMAGED);
    }

    if (!done.keep) {
      return;
    }

    if (toStorage) {
      written.push(done.blob);
      await storePieces(done, true);

      const hash = bytesToHex(await sha256(done.digests));
      // Content this device or this backup already has is kept once.
      const same = [...fileIndex.blobs.values(), ...newBlobs].find(row => row.hash === hash && row.size === done.size);
      const blob = same?.id ?? done.blob;

      if (same) {
        await fileStore.remove([done.blob]);
      } else {
        newBlobs.push({ id: done.blob, size: done.size, count: done.count, hash });
      }

      attachments.push({ type: ChangeType.Attach, attachment: { chat: done.chat, message: done.id, blob } });
    } else {
      blobs.set(memoryFileKey(done.chat, done.id), new Blob(done.parts));
    }

    restoredFiles.add(memoryFileKey(done.chat, done.id));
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

  const startFile = (record: FileRecord) => {
    const { chat, id, size } = record;

    if (typeof id !== 'string' || !/^[\w.-]{1,70}$/.test(id) || !Number.isSafeInteger(size) || size < 0) {
      throw new AppError(DAMAGED);
    }

    incoming = {
      chat,
      id,
      size,
      received: 0,
      keep: plan.media && contacts.has(chat),
      blob: bytesToB64(randomBytes(12)),
      count: Math.ceil(size / FILE_CHUNK),
      pending: [],
      pendingBytes: 0,
      next: 0,
      digests: new Uint8Array(Math.ceil(size / FILE_CHUNK) * 32),
      parts: [],
    };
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

    if (toStorage) {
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
        await finishFile();
      }

      switch (type) {
        case RecordType.Info: {
          const info = await records.json<BackupInfo>(plain);

          profile = {
            picture: isPicture(info.picture) ? info.picture : null,
            firstName: isName(info.firstName) ? info.firstName : '',
            lastName: isName(info.lastName) ? info.lastName : '',
            mood: isMood(info.mood) ? info.mood : '',
            phone: isPhone(info.phone) ? info.phone : '',
            about: isAbout(info.about) ? info.about : '',
            birthday: isBirthday(info.birthday) ? info.birthday : '',
          };
          break;
        }
        case RecordType.Contact:
          await readContact(await records.json<ContactRecord>(plain));
          break;
        case RecordType.File:
          startFile(await records.json<FileRecord>(plain));
          break;
        case RecordType.Chunk:
          await addPiece(plain);
          break;
        case RecordType.ZippedChunk:
          await addPiece(await unzipBytes(plain, MAX_RECORD_BYTES));
          break;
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
  const replaced = new Set([...contacts.keys(), ...plan.remove]);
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
    });

    return { contacts: merged, conversations, profile };
  }

  const unread = Object.fromEntries(Object.entries(current.unread).filter(([id]) => !replaced.has(id)));

  try {
    await data.write([
      ...[...replaced].map((chat): Change => ({ type: ChangeType.DeleteChat, chat })),
      ...[...chats].map(([chat, list]) => rowsOf(chat, list)),
      ...newBlobs.map((blob): Change => ({ type: ChangeType.PutBlob, blob })),
      ...attachments,
      ...contactsWrites(merged),
      setValue(ValueName.Unread, unread),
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

  dropMemoryFiles();

  return { contacts: merged, conversations: {}, profile };
};
