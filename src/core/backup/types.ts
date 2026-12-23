import type { Contact } from '../contacts/types.ts';
import type { StoredMessage } from '../history/types.ts';
import type { ProfileState } from '../profile/types.ts';

// Readable without the password: only what is needed to open the rest.
export type BackupHeader = {
  // Salt of the password's key (Argon2id).
  salt: string;
  // The backup's own key, encrypted with the password's key.
  key: string;
};

export type BackupChat = {
  id: string;
  // The contact's name as it was shown (see shownName), '' for none.
  name: string;
  messages: number;
  // Whether its files and voice/video messages are in the backup, and their size.
  media: boolean;
  mediaBytes: number;
};

export type BackupInfo = {
  createdAt: number;
  // The contacts' chats, each with a Contact record right after this one, in the same order.
  chats: BackupChat[];
  // Notes (see NOTES_KEY), when they are in the backup: they have no contact.
  notes?: Omit<BackupChat, 'id' | 'name'>;
  // Our profile, with the parts hidden from our contacts (checked by parseProfile when read).
  profile: ProfileState;
  // Whether contacts were told what we have seen (see SettingsState.tellSeen).
  tellSeen: boolean;
  // The saved map's size, when it is in the backup.
  map?: number;
};

export type ContactRecord = {
  contact: Contact;
  // Our private key for this contact (PKCS#8, base64url).
  key: string | null;
};

export type PageRecord = {
  chat: string;
  messages: StoredMessage[];
};

// The messages of `chat` pinned on the device that made the backup (see Pins): its own and the shared ones. The
// changes still to send aren't in it: a restored chat sends nothing old.
export type PinsRecord = {
  chat: string;
  mine?: string[];
  shared?: string[];
};

// A file message of `chat` and the content it uses (a ContentRecord's id).
export type FileRecord = {
  chat: string;
  id: string;
  content: number;
};

// A file's content, numbered in this backup; `chats` use it (so a restore knows whether it is wanted).
export type ContentRecord = {
  id: number;
  size: number;
  chats: string[];
};

export type MapRecord = {
  // The newest map build the device knew of.
  build?: string;
};

// A saved map piece, as mapStore lists it, and the size of its bytes as saved.
export type MapPieceRecord = {
  name: string;
  build: string;
  seen: number;
  size: number;
  keep?: boolean;
};

// What to put into a backup, per chat (a contact's, or Notes).
export type ChatChoice = {
  id: string;
  media: boolean;
};
