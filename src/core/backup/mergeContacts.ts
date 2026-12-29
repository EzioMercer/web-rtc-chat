import type { Contact } from '../contacts/types.ts';
import type { Permission } from '../privacy/types.ts';
import { keepReachable } from './keepReachable.ts';
import { restoredExceptions } from './restoredExceptions.ts';

// Puts the restored contacts into the list: same id replaces, new ones go at the end, `remove` goes away. `taken`: what
// contacts may see or do that the backup decides (see restoredPermissions), so its exceptions to that come too.
export const mergeContacts = (
  current: Contact[],
  restored: Contact[],
  remove: Set<string>,
  taken: Set<Permission>,
): Contact[] => {
  const byId = new Map(restored.map(contact => [contact.id, contact]));
  const kept = current.filter(contact => !remove.has(contact.id)).map((here) => {
    const back = byId.get(here.id);

    return { ...(back ? keepReachable(here, back) : here), ...restoredExceptions(here, back, taken) };
  });
  const there = new Set(kept.map(({ id }) => id));

  return [
    ...kept,
    ...[...byId.values()].filter(({ id }) => !there.has(id))
      .map(back => ({ ...back, ...restoredExceptions(undefined, back, taken) })),
  ];
};
