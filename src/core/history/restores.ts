import { data } from '../storage/data.ts';
import { type BlobRow, type Change, ValueName } from '../storage/engineTypes.ts';
import { readValue } from '../storage/readValue.ts';
import { setValue } from '../storage/setValue.ts';
import { fileIndex } from './fileIndex.ts';
import { isSaving } from './isSaving.ts';

// A backup whose text is here, and whose files are coming or were interrupted.
export type Restore = {
  // When the backup was made.
  at: number;
  // Its saved map is wanted too.
  map?: boolean;
  // Its contents still to come when this was written: each one's number in the backup, and its id here (see
  // fileIndex.toCome). Those that came since aren't taken off: their rows say so.
  contents: [number, string][];
};

type SavedRestores = Record<string, Restore>;

let list = new Map<string, Restore>();

const isRestore = (value: Partial<Restore> | null): value is Restore => Number.isFinite(value?.at)
  && Array.isArray(value?.contents)
  && value.contents.every(entry => Array.isArray(entry) && Number.isSafeInteger(entry[0])
    && typeof entry[1] === 'string');

// Without what came or was deleted since, and the backups nothing is missing of any more.
const pending = () => new Map([...list].flatMap(([id, restore]): [string, Restore][] => {
  const contents = restore.contents.filter(([, blob]) => fileIndex.toCome(blob));

  return contents.length ? [[id, { ...restore, contents }]] : [];
}));

const saving = (all: Map<string, Restore>): Change => setValue(
  ValueName.Restores,
  Object.fromEntries(all) satisfies SavedRestores,
);

// The same backup restored again: what other chats still wait for from it stays.
const joined = (backup: string, restore: Restore): Restore => ({
  ...restore,
  contents: [...pending().get(backup)?.contents ?? [], ...restore.contents],
});

// The backups restored on this device whose files aren't all here, by the backup's own id (see BackupInfo.id):
// choosing the same backup again brings only those. Saved with the rows of the files they are about.
export const restores = {
  // The backups with files still to come, each with only those.
  all: (): Map<string, Restore> => pending(),
  get: (backup: string): Restore | undefined => pending().get(backup),
  // The change that saves the list with `restore` added (it is read again with the restored chats, see `load`).
  adding: (backup: string, restore: Restore): Change => saving(pending().set(backup, joined(backup, restore))),
  // The same in memory only, for a temporary identity.
  add: (backup: string, restore: Restore) => {
    list.set(backup, joined(backup, restore));
  },
  // Forgets, also in what is saved, what came or was deleted since.
  tidy: async () => {
    list = pending();

    if (isSaving()) {
      await data.write([saving(list)]);
    }
  },
  // The change that saves the list as it is.
  save: (): Change => saving(pending()),
  // Reads the saved list: which of the contents in `rows` are still to come.
  load: async (rows: Map<string, BlobRow>): Promise<Set<string>> => {
    const saved = Object.entries(await readValue<SavedRestores>(ValueName.Restores) ?? {});

    list = new Map(saved.filter(([, restore]) => isRestore(restore)));

    return new Set([...list.values()].flatMap(({ contents }) => contents.map(([, blob]) => blob))
      .filter(blob => rows.has(blob)));
  },
};
