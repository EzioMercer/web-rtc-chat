import type { Contact } from '../contacts/types.ts';
import type { ProfilePart } from '../profile/types.ts';
import { keepReachable } from './keepReachable.ts';
import { restoredExceptions } from './restoredExceptions.ts';

// Puts the restored contacts into the list: same id replaces, new ones go at the end, `remove` goes away. `taken`: the
// parts of our profile that come from the backup, which decides who sees them.
export const mergeContacts = (
  current: Contact[],
  restored: Contact[],
  remove: Set<string>,
  taken: Set<ProfilePart>,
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
