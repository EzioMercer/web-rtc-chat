import type { Contact } from '../contacts/types.ts';
import { keepReachable } from './keepReachable.ts';

// Puts the restored contacts into the list: same id replaces, new ones go at the end, `remove` goes away.
export const mergeContacts = (current: Contact[], restored: Contact[], remove: Set<string>): Contact[] => {
  const byId = new Map(restored.map(contact => [contact.id, contact]));
  const kept = current.filter(contact => !remove.has(contact.id)).map((contact) => {
    const back = byId.get(contact.id);

    return back ? keepReachable(contact, back) : contact;
  });
  const there = new Set(kept.map(({ id }) => id));

  return [...kept, ...[...byId.values()].filter(({ id }) => !there.has(id))];
};
