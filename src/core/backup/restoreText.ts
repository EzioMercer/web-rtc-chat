import type { ChatState } from '../chat/types.ts';
import type { Contact } from '../contacts/types.ts';
import { isSaving } from '../history/isSaving.ts';
import { memoryFiles } from '../history/memoryFiles.ts';
import { contactKeys } from '../identity/contactKeys.ts';
import { parseProfile } from '../profile/parseProfile.ts';
import { restoredProfile } from '../profile/restoredProfile.ts';
import { checkSpace } from './checkSpace.ts';
import { chooseChats } from './chooseChats.ts';
import type { RecordReader } from './createRecordReader.ts';
import { importContactKeys } from './importContactKeys.ts';
import { keepText } from './keepText.ts';
import { mergeContacts } from './mergeContacts.ts';
import { readText } from './readText.ts';
import { type PermissionSource, restoredPermissions } from './restoredPermissions.ts';
import type { RestorePlan } from './RestorePlan.ts';
import { saveText } from './saveText.ts';
import { spaceFor } from './spaceFor.ts';

// Restores the text of a backup, the first part of the file (see writeText), into this identity: into storage, or into
// memory for a temporary one. All of it is read and checked first; only then, in one write, the restored chats take the
// place of the old ones and our keys and the contact list switch over, so a damaged file, a cancel or a closed tab
// changes nothing. The files' contents follow in the same file (see restoreFiles). `current` and `ours`: this device's
// contacts, and its profile and whether contacts are told what we have seen. Returns the new contact list, our profile
// (this device's itself if none of it came back), whether contacts were told what we have seen there, which chats were
// replaced, and, kept only in memory, the restored ones.
export const restoreText = async (
  records: RecordReader,
  plan: RestorePlan,
  current: Contact[],
  ours: PermissionSource,
  onRead: (position: number) => void,
  signal: AbortSignal,
) => {
  const text = await readText(records, onRead, signal);
  const chosen = chooseChats(text, plan);
  const wanted = text.contacts.filter(({ contact }) => plan.include.has(contact.id));
  const keys = await importContactKeys(wanted);
  const backup = { profile: parseProfile(text.info.profile), tellSeen: text.info.tellSeen !== false };
  const contacts = mergeContacts(
    current,
    wanted.map(({ contact }) => contact),
    plan.remove,
    restoredPermissions(ours, backup),
  );

  await checkSpace(spaceFor(text, chosen, records.position()));
  signal.throwIfAborted();

  const replaced = new Set([...chosen.messages.keys(), ...plan.remove]);
  const before = new Map([...replaced].map(id => [id, contactKeys.get(id)]));
  let kept: ChatState = {};

  // Saved with the contact list.
  replaced.forEach(id => contactKeys.delete(id));
  keys.forEach((key, id) => contactKeys.set(id, key));

  if (isSaving()) {
    try {
      await saveText(text, chosen, contacts, replaced);
    } catch (err) {
      before.forEach((key, id) => (key ? contactKeys.set(id, key) : contactKeys.delete(id)));

      throw err;
    }
  } else {
    kept = keepText(text, chosen, replaced);
  }

  // Files of the chats being replaced, still in memory, must not stand in for the restored ones.
  [...memoryFiles.keys()]
    .filter(key => replaced.has(key.split('\n')[0]))
    .forEach(key => memoryFiles.delete(key));

  return {
    contacts,
    replaced,
    chats: kept,
    profile: restoredProfile(ours.profile, backup.profile),
    tellSeen: backup.tellSeen,
  };
};

export type RestoredText = Awaited<ReturnType<typeof restoreText>>;
