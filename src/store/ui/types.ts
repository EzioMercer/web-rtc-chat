import type { ReplyPart } from '../../core/chat/types.ts';

// The message our next one answers, and the part of it if only some of its words were chosen (see SelectionReply).
export type Replying = {
  id: string;
  part?: ReplyPart;
};

export type UiState = {
  // Open conversation: a contact id, the manual connection, or none (shows the list on phones).
  selected: string | null;
  // What is typed in the search above the chat list; empty: no search. Not saved.
  search: string;
  // The conversation being searched (see FindBar), always the open one; null: none. Not saved.
  finding: string | null;
  // The message the open conversation is to show, asked for from outside its list (a search, a contact's page); null:
  // none. A new object each time, so the same one can be gone to again. Not saved.
  goal: ChatGoal | null;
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
};

// A message of conversation `key` to go to. `words`: what a search was for, to light up in it. `stays`: lit until
// another one is gone to or the search ends, not only for a moment. `focus`: the focus goes there too (from a window
// that closed).
export type ChatGoal = {
  key: string;
  id: string;
  words?: string;
  stays?: boolean;
  focus?: true;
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
