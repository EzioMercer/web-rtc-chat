import { contactKeys } from '../../../core/identity/contactKeys.ts';
import { closeSession } from '../../../core/webrtc/closeSession.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { addNotice } from '../../chat/chatSlice.ts';
import { contactAdded, contactReplaced } from '../../contacts/contactsSlice.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { sessionStatusChanged } from '../../sessions/sessionsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { SessionStatus } from '../../sessions/types.ts';
import { AppError } from '../../../core/i18n/AppError.ts';
import { shownName } from '../../../core/contacts/shownName.ts';

type NewContact = {
  // Where our new key for them is (contactKeys), and their id if they are new.
  id: string;
  name: string;
  identity: string;
  secret: string;
  safety: string;
  // Id of an existing contact this one replaces (e.g. they lost their device), or null for a new one.
  replaceId: string | null;
};

// Adds a contact, or replaces one. Returns its id.
export const saveContact = ({ id, name, identity, secret, safety, replaceId }: NewContact): AppThunk<string> => (
  dispatch,
  getState,
) => {
  const key = contactKeys.get(id);

  if (!key) {
    throw new AppError('errors.keyMissing');
  }

  const old = getState().contacts.list.find(c => c.id === replaceId);
  const contact: Contact = {
    id: old?.id ?? id,
    // Empty: the name they gave themselves is shown (see shownName). The same person on a new device keeps theirs until
    // the new device sends its own.
    name: name.trim() || old?.name || '',
    ...(old?.firstName ? { firstName: old.firstName } : {}),
    ...(old?.lastName ? { lastName: old.lastName } : {}),
    favourite: old?.favourite ?? false,
    // Added again with a new invite: still blocked until unblocked.
    blocked: old?.blocked ?? false,
    archived: old?.archived ?? false,
    ...(old?.snoozedUntil === undefined ? {} : { snoozedUntil: old.snoozedUntil }),
    // They see of us what they saw before.
    ...(old?.hiddenParts ? { hiddenParts: old.hiddenParts } : {}),
    ...(old?.shownParts ? { shownParts: old.shownParts } : {}),
    verified: false,
    identity,
    myKey: key.publicKey,
    safety,
    secrets: [secret],
    sendSecret: secret,
    lastConnected: old?.lastConnected ?? null,
  };

  // Saved with the contact list (see persistence), so it must be in place first.
  contactKeys.delete(id);
  contactKeys.set(contact.id, key);

  if (!old) {
    dispatch(contactAdded(contact));

    return contact.id;
  }

  const session = sessions.get(old.id);

  // The connection belonged to the old keys.
  if (session) {
    closeSession(session);
    dispatch(sessionStatusChanged({ key: old.id, status: SessionStatus.Idle }));
  }

  dispatch(contactReplaced({ id: old.id, contact }));
  dispatch(addNotice({
    key: old.id,
    notice: {
      key: old.verified ? 'notice.keysChangedVerified' : 'notice.keysChanged',
      values: { name: shownName(contact) || { key: 'contacts.defaultName' } },
    },
  }));

  return contact.id;
};
