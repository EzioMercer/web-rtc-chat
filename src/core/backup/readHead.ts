import { AppError } from '../i18n/AppError.ts';
import { DAMAGED } from './config.ts';
import type { RecordReader } from './createRecordReader.ts';
import { RecordType } from './RecordType.ts';
import type { BackupInfo, ContactRecord } from './types.ts';
import { validContact } from './validContact.ts';

// A backup's own id (see BackupInfo.id) names it in what is saved of its restore.
const ID = /^[\w-]{16,64}$/;

const damaged = () => new AppError(DAMAGED);

const readInfo = async (records: RecordReader): Promise<BackupInfo> => {
  const first = await records.next();
  const info = first.type === RecordType.Info ? await first.json<BackupInfo>() : null;

  if (!info || typeof info.id !== 'string' || !ID.test(info.id) || !Number.isFinite(info.createdAt)
    || !Number.isFinite(info.textBytes)
    || !Array.isArray(info.chats) || !info.chats.every(chat => typeof chat?.name === 'string')) {
    throw damaged();
  }

  return info;
};

const readContact = async (records: RecordReader, id: string): Promise<ContactRecord> => {
  const next = await records.next();
  const record = next.type === RecordType.Contact ? await next.json<ContactRecord>() : null;

  if (!record || !validContact(record.contact) || record.contact.id !== id) {
    throw damaged();
  }

  return record;
};

// The start of a backup: what is in it and its contacts, enough to choose what to restore.
export const readHead = async (records: RecordReader) => {
  const info = await readInfo(records);
  const contacts: ContactRecord[] = [];

  for (const { id } of info.chats) {
    contacts.push(await readContact(records, id));
  }

  return { info, contacts };
};
