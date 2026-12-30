import type { Contact } from '../contacts/types.ts';
import type { StoredMessage } from '../history/types.ts';
import type { ProfileState } from '../profile/types.ts';
import type { SpeechRow } from '../speech/types.ts';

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
  // This backup's own random id: how a restore that was interrupted knows it again (see restores).
  id: string;
  createdAt: number;
  // About how many bytes of the file its text takes, for the progress of a restore.
  textBytes: number;
  // The contacts' chats, each with a Contact record right after this one, in the same order.
  chats: BackupChat[];
  // Notes (see NOTES_KEY), when they are in the backup: they have no contact.
  notes?: Omit<BackupChat, 'id' | 'name'>;
  // Our profile, with the parts hidden from our contacts (checked by parseProfile when read).
  profile: ProfileState;
  // Whether contacts were told what we have seen (see SettingsState.tellSeen), but for the exceptions to it.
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

// File messages of `chat`, each with the number of its content (see ContentsRecord).
export type FilesRecord = {
  chat: string;
  files: [string, number][];
};

// A file's content: its number in this backup, its size, and its fingerprint (see core/history/fingerprints).
export type BackupContent = { id: number; size: number; hash: string };

export type ContentsRecord = { contents: BackupContent[] };

// What is said in contents of this backup, each by its content's number, as it is saved (see SpeechRow).
export type SpeechRecord = { speech: [number, SpeechRow][] };

export type ContentRecord = { id: number };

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

// How many records come before this one.
export type EndRecord = { records: number };

// What to put into a backup, per chat (a contact's, or Notes).
export type ChatChoice = {
  id: string;
  media: boolean;
};
