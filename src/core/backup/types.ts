import type { Contact } from '../../store/contacts/types.ts';
import type { StoredMessage } from '../history/types.ts';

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
  chats: BackupChat[];
  // Our picture, name, mood, phone number, description and birthday (see ProfileState), those we had.
  picture?: string;
  firstName?: string;
  lastName?: string;
  mood?: string;
  phone?: string;
  about?: string;
  birthday?: string;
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

// What to put into a backup, per chat.
export type ChatChoice = {
  id: string;
  media: boolean;
};
