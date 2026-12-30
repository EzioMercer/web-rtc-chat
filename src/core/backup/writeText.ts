import { LIST_PER_RECORD } from './config.ts';
import type { CollectedBackup } from './collectBackup.ts';
import type { createBackupWriter } from './createBackupWriter.ts';
import { RecordType } from './RecordType.ts';
import { slices } from './slices.ts';
import type { BackupInfo, ContentsRecord, EndRecord } from './types.ts';

// The first part of a backup: what is in it, the contacts, every chat's messages, pins and files' numbers, what is said
// in the files, the list of the contents that follow, and the mark that this part is complete. A restore needs nothing
// else before the app opens.
export const writeText = async (
  writer: Awaited<ReturnType<typeof createBackupWriter>>,
  { info, contacts, chats, contents }: CollectedBackup,
  mapBytes: number | undefined,
  onWork: (work: number) => void,
  signal: AbortSignal,
) => {
  const head: BackupInfo = { ...info, ...(mapBytes === undefined ? {} : { map: mapBytes }) };

  await writer.json(RecordType.Info, head);

  for (const contact of contacts) {
    await writer.json(RecordType.Contact, contact);
  }

  for (const { type, plain, work } of chats) {
    signal.throwIfAborted();
    await writer.record(type, plain);
    onWork(work);
  }

  for (const part of slices(contents, LIST_PER_RECORD)) {
    const list: ContentsRecord = { contents: part.map(({ id, size, hash }) => ({ id, size, hash })) };

    await writer.json(RecordType.Contents, list);
  }

  const end: EndRecord = { records: writer.count() };

  await writer.json(RecordType.TextEnd, end);
};
