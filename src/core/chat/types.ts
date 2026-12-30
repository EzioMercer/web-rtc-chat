import type { TextRef } from '../i18n/types.ts';
import type { Speech, TimeRange } from '../speech/types.ts';
import type { Unsure } from '../time/types.ts';

// Strings: they are also the CSS class names of the message bubbles.
export enum MessageAuthor {
  Me = 'me',
  Peer = 'peer',
  System = 'system',
}

// Saved or sent as numbers: never change a value; add new ones at the end.
export enum MessageKind {
  Text = 0,
  File = 1,
  Location = 2,
  // Their message that we deleted (see DeletedMessage).
  Deleted = 3,
}

// Saved or sent as numbers: never change a value; add new ones at the end.
export enum NoteType {
  Voice = 0,
  Video = 1,
}

// Saved or sent as numbers: never change a value; add new ones at the end.
export enum FileStatus {
  Transferring = 0,
  Done = 1,
  Failed = 2,
  // Ours: not sent yet, it goes when the connection opens (see sendPending).
  Waiting = 3,
}

// Why a file failed, put into words where it is shown. Saved as numbers: never change a value; add new ones at the end.
export enum FileError {
  // Something unexpected.
  Unknown = 0,
  // Theirs: the app was closed while it came. Ours: while its smaller copy was being made (see FileMessage.making).
  Interrupted = 1,
  // Restored from a backup made without media.
  LeftOut = 2,
  // Restored from a backup, which didn't have it: it was missing on the device that made it.
  MissingInBackup = 3,
  // Ours: too big for the TURN relay the connection goes through.
  TooBigForRelay = 4,
  // Ours: the connection moved to the TURN relay while it went, and it is too big for that.
  MovedToRelay = 5,
  // Theirs: too big to come through the TURN relay.
  TooBigToReceive = 6,
  // Theirs: it couldn't be unzipped.
  Damaged = 7,
  // Saved, but its content is missing on this device.
  MissingOnDevice = 8,
  // Saved, but it couldn't be opened.
  NotOpened = 9,
  // Theirs: it arrived, but this device couldn't save it (most likely out of room).
  NotSaved = 11,
  // Ours: its smaller copy was to be made, and couldn't be (a video, see smallerVideo).
  NotSmaller = 12,
}

// The part of the answered message a reply answers, when it answers only a part. Of a voice or round video message, a
// stretch of its sound: never the words said there, which each device writes out for itself, or doesn't (see
// core/speech). Of any other, some of its words: a copy of them and where they
// start in its text or caption (in UTF-16 units, as the text box counts them). Only there, exactly, and never all of
// it (see fitsPart). The copy stays as it was: the quote shows what was answered. An edit of the message moves `at`
// with the words (see movePart); one that changed those words, or a reply to an earlier version of it, has no `at`:
// its quote still shows the words, and a tap only goes to the message.
export type ReplyPart = WordsPart | TimeRange;

export type WordsPart = {
  text: string;
  at?: number;
};

// How messages answer each other, kept on both ends: a reply has the id of the message it answers, and that message
// has the ids of its replies. Both are ids in this chat (see toTheirId for the other side's). When either one is
// deleted, the other forgets it: a reply whose message is gone is a normal message again, and its part goes with it.
// The quote of a reply to a whole message is drawn from that message as it is now; of a reply to a part, from `part`.
// `version`: the answered message's edit number when it was answered (see Edits; missing: 0), so a quote of a message
// edited since says so. Times can't tell: a reply and an edit can cross on the way.
export type ReplyLinks = {
  replyTo?: string;
  replies?: string[];
  part?: ReplyPart;
  version?: number;
};

// One place where an edit changed a message's text or caption: at `at` (in UTF-16 units of the text before it),
// the words `cut` were taken out and `add` put in. An edit is a list of these, in the order of the text, none
// overlapping (see makeEdit), and travels as that list, not as the whole new text. `cut` is the removed words
// themselves, not their length, so a device whose text isn't the one the edit was made on finds out (see applyEdit).
export type EditChange = {
  at: number;
  cut: string;
  add: string;
};

// One edit of ours the other side hasn't confirmed yet: its number and its changes.
export type EditStep = {
  v: number;
  changes: EditChange[];
};

// Our texts and captions can be edited, with no time limit and no old versions kept (see editMessage). `edited`: how
// many times (missing: never), the same number on both sides, as each applies every edit in turn; `editedAt`: when the
// last one was made (ours) or came (theirs). `edits`: ours, the edits not confirmed yet, sent whenever a connection
// opens until they are (they may be at any of them); the oldest one confirmed is the start the others go from.
export type Edits = {
  edited?: number;
  editedAt?: number;
  edits?: EditStep[];
};

// Passed on from another chat (see forwardMessages): the sender's app says so, nobody can check it, and it never says
// who wrote it. A message forwarded without the mark is simply the sender's own.
export type ForwardMark = {
  forwarded?: true;
};

// Each side's reaction to a message: one emoji each (see isEmoji), or none. Either side's message can have both. A
// change of ours (set, replaced or taken away) goes to the other side as the whole of ours, never as a change, so a
// copy does no harm; until they confirm it (`telling`), it is sent whenever a connection opens (see needsCare). Theirs
// changes only `theirs`. Deleting the message takes both with it. Missing: neither.
export type Reactions = {
  mine?: string;
  theirs?: string;
  telling?: true;
};

export type Reacted = {
  reactions?: Reactions;
};

// Ours: they told us they have seen it (see SeenSignal). It shows as read once it arrived.
export type SeenMark = {
  seen?: true;
};

export type TextMessage = ReplyLinks & ForwardMark & Edits & Reacted & SeenMark & {
  kind: MessageKind.Text;
  id: string;
  from: MessageAuthor;
  text: string;
  // When it was written (ours) or came (theirs): ms since 1970 in UTC (so it means the same in every time zone), the
  // world's time (see core/time). Shown in the device's own time zone. Never before the message above it: a chat's
  // order is the order its messages were added in, and its times only go forward (see pushMessage).
  at: number;
  // Stamped while the world's time wasn't known: `at` is the device clock's until it is (see settledTimes).
  unsure?: Unsure;
  // Our messages: waiting for the other side to confirm it arrived (sent again when the connection reopens).
  pending?: boolean;
  // Ours, pending: the open connection took it (it may be on its way). Cleared when the connection closes.
  sent?: boolean;
  // Ours: a connection took it at least once, so it may have arrived (it can't be held back with "Don't send").
  tried?: boolean;
  // The app's own note (from System, `text` empty): saved as a text key and its values, put into words where it is
  // shown, so it follows the language.
  notice?: TextRef;
};

// A voice or video message recorded in the app. `duration` is in ms (recorded WebM files don't say how long they are);
// `wave` is the loudness over time for voice messages, 0-31 per bar.
export type MediaNote = {
  type: NoteType;
  duration: number;
  wave?: number[];
};

// How wide and high a picture or video is, in its own pixels, turned as it is shown.
export type Frame = {
  width: number;
  height: number;
};

export type FileMessage = ReplyLinks & ForwardMark & Edits & Reacted & SeenMark & {
  kind: MessageKind.File;
  id: string;
  from: MessageAuthor;
  name: string;
  size: number;
  mime: string;
  // Object URL of the file (in memory); on the receiving side it is set once the whole file arrived.
  url: string | null;
  transferred: number;
  status: FileStatus;
  // Why it failed.
  error?: FileError;
  // Set for voice and video messages.
  note?: MediaNote;
  // A picture's or video's own size, once known: read when it was chosen, sent with it, and what it turned out to be
  // when shown (see frameSeen). Its place in the chat is as big from the start (see mediaBox).
  frame?: Frame;
  // What is said in it, if this device wrote it out (see core/speech): saved with its content, not with the message,
  // and never sent.
  speech?: Speech;
  // Text sent with the file, shown under it (see isMessageText). Voice and video messages have none.
  caption?: string;
  // Sent zipped: this many bytes travel (and count toward the TURN limit) instead of `size`.
  packed?: number;
  // As for texts (see TextMessage).
  at: number;
  unsure?: Unsure;
  // Ours: a transfer of it broke, so it may have arrived (as for texts, see TextMessage).
  tried?: boolean;
  // Ours, on its way (they show it), but others go before it (see uploadTurn): nothing of it is sent yet.
  queued?: true;
  // A smaller copy of it is still being made (see core/media/smaller), this percent of it done; for theirs 0. Until it
  // is, the name, type and size are the chosen file's, nothing of it is on this device but what shows it (`url`), and
  // only its place is offered to them.
  making?: number;
  // Ours, failed: it won't come after all, but they show it from its offer. They are told until they confirm it (see
  // FileStopSignal), also before it is offered again (Send again).
  withdraw?: true;
};

// A place on Earth, in degrees; `accuracy` is in metres (how far off it may be).
export type GeoPoint = {
  lat: number;
  lng: number;
  accuracy?: number;
};

// A place shared in the chat: once, or live (it moves with the sender until `liveUntil`). A live one starts like a
// one-time one (sent again until confirmed); its moves then go without a confirmation, and an early stop with one.
export type LocationMessage = GeoPoint & ReplyLinks & ForwardMark & Reacted & SeenMark & {
  kind: MessageKind.Location;
  id: string;
  from: MessageAuthor;
  // As for texts (see TextMessage).
  at: number;
  unsure?: Unsure;
  // Live location: when it stops, on this device's clock (an early stop sets it to the time of the stop). Missing
  // for a one-time location.
  liveUntil?: number;
  // Live location shared until it is stopped: `liveUntil` moves on with each move (see LIVE_OPEN_MS), and no time
  // left is shown.
  open?: boolean;
  // Live location: when the place last came (theirs) or was last sent (ours).
  updatedAt?: number;
  // Ours: waiting for the other side to confirm it arrived (sent again, in its latest state, when the connection
  // reopens). For a live one, only its start.
  pending?: boolean;
  // As for texts (see TextMessage).
  sent?: boolean;
  tried?: boolean;
  // Ours, stopped early: the stop isn't confirmed yet. It is sent until then, or until this time, when the other
  // side ends it by itself anyway (when it would have ended).
  stopUntil?: number;
};

// A message we deleted on our side, never shown. Theirs leaves only its id and time, so a copy they send again (when
// our confirmation was lost) is known and dropped: they send copies when a connection opens, so it goes once a
// connection that opened after it came has been open a while (see MARKER_KEEP_MS), but never before they confirmed a
// delete for everyone (`tell`). Ours leaves one only while they must still hear of it, sent whenever a connection opens
// until they confirm it (see markerLeft): one deleted for everyone (`tell`), a file offered that won't come
// (`withdraw`: gone there too, unless it arrived), a live location's stop (`stop`: its last place, only until `until`,
// when their side ends it anyway). Other messages of ours are simply removed.
export type DeletedMessage = {
  kind: MessageKind.Deleted;
  id: string;
  from: MessageAuthor;
  at: number;
  // The deleted message's, until its time is known (see TextMessage).
  unsure?: Unsure;
  until?: number;
  stop?: GeoPoint;
  tell?: true;
  withdraw?: true;
};

export type Message = TextMessage | FileMessage | LocationMessage | DeletedMessage;

// What of a chat is unread. `from`: the first of their messages not seen yet; the count is worked out from the chat
// (their messages from there on), so it stays right when one is deleted. A message is seen once it has been on
// screen, and so is every one before it (see messagesSeen): `from` moves past it. `dot`: marked as unread by hand,
// without a count. Empty: read.
export type Unread = {
  from?: string;
  dot?: boolean;
};

// One change of the shared pins (see Pins) the other side hasn't confirmed yet: message `id` pinned or unpinned.
export type PinChange = {
  id: string;
  on: boolean;
};

// A chat's pinned messages, in two lists that are shown together, each message once, in the chat's order: ours alone
// (`mine`, never sent) and the shared ones (`shared`), which either side can change: each change goes to the other
// side (`sending`, the last one per message, sent whenever a connection opens until it is confirmed), and theirs
// changes only our `shared`. The two sides' lists can differ (an unpin for this device only takes it out of our
// `shared` without telling them): each change is only ever made, never compared. Deleting a message takes it out of
// both, and its change waiting to go with it. Missing lists are empty.
export type Pins = {
  mine?: string[];
  shared?: string[];
  sending?: PinChange[];
};

// How far a message can be pinned (see pinReach).
export enum PinReach {
  None = 0,
  // On this device only.
  Me = 1,
  // On this device, or on both.
  Everyone = 2,
}

// Everything kept of one chat, together: in the store, and saved on the device, encrypted (see core/history), except
// for temporary identities and the manual connection. One more thing kept per chat goes here, in newChat, and, where it
// is saved, in StoredChatInfo and loadHistory; saving it as it changes comes by itself. None is ever missing, only
// empty.
export type Chat = {
  // Its loaded messages, in the chat's order: a saved chat is read in pages. The newest ones always are loaded, from
  // the first unread one on; so are the messages on its waiting list, and those that something needed (an old
  // message a reply answers, one shown from a date).
  messages: Message[];
  // The ids of its loaded messages that have saved messages right before them that aren't loaded (or may have: one
  // loaded on its own is here until what is before it is read). The stretches between them are whole: nothing saved
  // lies between two loaded messages there. Empty: the whole chat is loaded.
  gaps: string[];
  // The ids of its messages that still need something done (see needsCare): only these are looked at to send, give up,
  // end or remove, however long the chat is.
  waiting: string[];
  unread: Unread;
  // Its pinned messages, always loaded.
  pins: Pins;
  // The ids of their messages we have seen and tell them about, until they confirm it: sent as each is seen and
  // whenever a connection opens (see SeenSignal). One seen while they may not know (Permission.ReadMarks) is never
  // here, so never told.
  telling: string[];
};

// Every chat with anything in it, by its key: a contact's id, Notes or the manual connection (see chatOf).
export type ChatState = Record<string, Chat>;
