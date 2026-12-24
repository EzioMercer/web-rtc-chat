import { type Change, ChangeType } from '../storage/engineTypes.ts';
import { fileIndex } from './fileIndex.ts';
import { restores } from './restores.ts';

// The files still to come from backups (see restores), as they are now, for a change of protection that forgets what is
// saved of files (see historySaver.reset): `putBack` after it; `changes` saves them where nothing was saved before.
export const keepAwaited = () => {
  const kept = [...restores.all().values()].flatMap(({ contents }) => contents.flatMap(([, blob]) => {
    const row = fileIndex.toCome(blob);

    return row ? [{ row, files: fileIndex.usersOf(blob) }] : [];
  }));

  return {
    putBack: () => kept.forEach(({ row, files }) => (
      files.forEach(({ chat, id }) => fileIndex.attach(chat, id, row, true))
    )),
    changes: (): Change[] => (kept.length
      ? [
          ...kept.flatMap(({ row, files }): Change[] => [
            { type: ChangeType.PutBlob, blob: row },
            ...files.map(({ chat, id }): Change => ({
              type: ChangeType.Attach,
              attachment: { chat, message: id, blob: row.id },
            })),
          ]),
          restores.save(),
        ]
      : []),
  };
};
