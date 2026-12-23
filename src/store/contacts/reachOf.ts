import { NOTES_KEY } from '../../core/chat/config.ts';
import type { ContactsState } from '../../core/contacts/types.ts';
import { ChatReach } from './ChatReach.ts';
import { isBlocked } from './isBlocked.ts';

// How far what we do in chat `key` goes: what its messages offer, and whether anything can be for everyone.
export const reachOf = (contacts: ContactsState, key: string): ChatReach => {
  if (key === NOTES_KEY) {
    return ChatReach.Here;
  }

  return isBlocked(contacts, key) ? ChatReach.Closed : ChatReach.Everyone;
};
