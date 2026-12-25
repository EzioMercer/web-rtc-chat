import type { ReplyPart } from '../../core/chat/types.ts';

// The message our next one answers, and the part of it if only some of its words were chosen (see SelectionReply).
export type Replying = {
  id: string;
  part?: ReplyPart;
};

export type UiState = {
  // Open conversation: a contact id, the manual connection, or none (shows the list on phones).
  selected: string | null;
  // The sidebar shows the archived contacts instead of the others. Not saved.
  archiveOpen: boolean;
  // Conversation key -> what our next message answers (see takeReply). Not saved.
  replying: Record<string, Replying>;
  // Conversation key -> the text being written in its box, kept while another chat is open (see Composer). Never
  // saved: a reload starts every box empty. An empty box has no entry.
  drafts: Record<string, string>;
  // Conversation key -> the message of ours being edited in its box (see Editing). Not saved.
  editing: Record<string, Editing>;
  // Where the "Unread messages" line goes in the open conversation: before the message that was the first unread
  // one when it was opened (or came into view again). It stays while the conversation is open. Not saved.
  unreadLine: { key: string; id: string } | null;
  // Messages selected in the open conversation, to forward, delete or copy together (see PickBar); null while none
  // are. Not saved.
  picking: Picking | null;
  // Chats selected in the chat list (contact ids, in the order they were ticked), to act on together (see
  // ChatPickBar); null while none are. Only one selection at a time: starting this one ends `picking`, and the other
  // way round. Not saved.
  chatPicking: string[] | null;
  // The contact whose page is open (see ContactDialog), whichever chat is; null while none is. Not saved.
  contactPage: string | null;
  // The message to go to in a conversation, asked for outside it (Show in chat on a contact's page): its list goes
  // there once it is on the screen, and takes this away. Not saved.
  goingTo: { key: string; id: string } | null;
};

// One of our messages being edited: its words are in the box (see UiState.drafts) meanwhile, and `before` is what was
// written there when it started, given back when it ends, saved or not. Replying and editing exclude each other.
export type Editing = {
  id: string;
  before: string;
};

// The conversation messages are selected in, and their ids, in the order they were ticked.
export type Picking = {
  key: string;
  ids: string[];
};
