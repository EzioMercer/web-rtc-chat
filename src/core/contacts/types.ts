import type { ProfilePart } from '../profile/types.ts';

export type Contact = {
  // Local id, never sent anywhere.
  id: string;
  // Chosen by us, only we see it; '' to show the name they gave themselves (see contactName).
  name: string;
  favourite: boolean;
  // Blocked by us: we don't listen on their mailboxes or connect to them, and they are not told (see blockContact).
  blocked: boolean;
  // Archived by us: left out of the contact list and shown under Archived instead. Only the list changes: messages,
  // calls and unread counts work as before, and they are not told.
  archived: boolean;
  // Snoozed by us: until this moment (ms since 1970; NO_END: until we end it) their messages come without
  // notifications; calls still ring, and they are not told (see isSnoozed). Not snoozed when missing; one that is over
  // stays until the next one.
  snoozedUntil?: number;
  // We compared the safety code with this contact.
  verified: boolean;
  // The safety code both sides worked out while adding each other (see inviteSafety).
  safety: string;
  // Their public key for us. Everything they send through relays must be signed by it.
  identity: string;
  // Our public key for them (the private half is in contactKeys). Nobody else gets it.
  myKey: string;
  // Shared mailbox secrets we listen on, newest first (old ones stay briefly while we rotate).
  secrets: string[];
  // The shared secret we use to reach them.
  sendSecret: string;
  // The picture they sent us (see core/profile); none when missing.
  picture?: string;
  // The name, mood, phone number, description and birthday they sent us (see ProfileInfo); none when missing.
  firstName?: string;
  lastName?: string;
  mood?: string;
  phone?: string;
  about?: string;
  birthday?: string;
  // Settings → Privacy's exceptions for them, in ProfilePart's order, none when missing: the parts of our profile they
  // don't see though our contacts do, and those they see though nobody else does (see seesPart). Never sent.
  hiddenParts?: ProfilePart[];
  shownParts?: ProfilePart[];
  // When we were last connected to them (ms since 1970), as this device saw it: set when the connection opens,
  // every few minutes while it stays open, and when it closes. Null until the first connection.
  lastConnected: number | null;
  // Delete chat for everyone asked (the request's id), until they confirm it: sent whenever a connection opens, before
  // anything else, however long it takes. While it waits, a blocked contact is still reached for it alone (see
  // isCutOff).
  clearChat?: string;
  // Their last Delete chat for everyone done here (the request's id): a copy of it sent again deletes nothing new.
  clearedBy?: string;
  // They let us delete their messages from their device too, as they last told us (see LetDeleteSignal); missing: they
  // don't, or haven't said yet.
  letsDelete?: true;
};

export type ContactsState = {
  // Display order: favourites first, each group in this order.
  list: Contact[];
};
