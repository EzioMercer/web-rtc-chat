import type { EditChange, Frame, MediaNote, ReplyPart } from '../chat/types.ts';
import type { ProfileInfo } from '../profile/types.ts';
import type { SessionRoute } from './SessionRoute.ts';
import type { TrackKind } from './TrackKind.ts';

// What a control channel message is (its `t`).
// Saved or sent as numbers: never change a value; add new ones at the end.
export enum ControlType {
  Text = 0,
  Ack = 1,
  Sdp = 2,
  Ice = 3,
  Call = 4,
  Rotate = 5,
  RotateAck = 6,
  RotateDone = 7,
  // Moving a call to a new, direct connection (see store/thunks/move).
  Move = 8,
  // Whether our end of the path is the TURN relay (see checkRoute).
  Route = 9,
  // Our profile's hashes, or its parts themselves; and asking for them (see store/thunks/profile).
  Profile = 10,
  ProfileAsk = 11,
  // A shared place, or the start of a live location (see store/thunks/location).
  Location = 12,
  // A live location's new place, or "still here".
  LocationMove = 13,
  // A live location stopped early.
  LocationStop = 14,
  // One of our files: what it is, before its bytes come on a channel of their own (see FileOfferSignal).
  FileOffer = 15,
  // A file we offered won't come after all (see FileStopSignal).
  FileStop = 16,
  // A message deleted for everyone (see DeleteSignal).
  Delete = 17,
  // The whole chat deleted for everyone (see ChatDeleteSignal).
  ChatDelete = 18,
  // One edit of one of our messages (see EditSignal).
  Edit = 19,
  // A message pinned or unpinned for everyone (see PinSignal).
  Pin = 20,
  Unpin = 21,
  // Our reaction to a message, or none (see ReactSignal).
  React = 22,
  // Their messages we have seen (see SeenSignal).
  Seen = 23,
  // Changes of the chat, numbered and confirmed together (see BatchSignal).
  Batch = 24,
  // Whether they may delete our messages from our device too (see LetDeleteSignal).
  LetDelete = 25,
}

// Saved or sent as numbers: never change a value; add new ones at the end.
export enum CallAction {
  Invite = 0,
  Accept = 1,
  Decline = 2,
  End = 3,
  State = 4,
  // They hear an echo of their own voice from our side (see useEchoDetector).
  Echo = 5,
  // Whether they look at our video: while they don't, it isn't sent (see videoWanted, tuneSenders).
  Watch = 6,
}

export type CallSignal =
  | { t: ControlType.Call; action: CallAction.Invite; video: boolean }
  | { t: ControlType.Call; action: CallAction.Accept | CallAction.Decline | CallAction.End | CallAction.Echo }
  // `screen`: they share their screen.
  | { t: ControlType.Call; action: CallAction.State; mic: boolean; cam: boolean; screen?: boolean }
  | { t: ControlType.Call; action: CallAction.Watch; watching: boolean };

// Steps of moving a call from the TURN relay to a new, direct connection, which is tested before the call goes over
// and kept until it holds (see store/thunks/move). The impolite side leads.
// Saved or sent as numbers: never change a value; add new ones at the end.
export enum MoveStep {
  // Leader: let's try a direct connection.
  Ask = 0,
  // Other side: yes; `kinds` says what our call sends (each a slot on the new connection).
  Ready = 1,
  // Leader: the new connection's offer, with what our call sends.
  Offer = 2,
  Answer = 3,
  // Over the new connection while it is tested: every ping must be answered in time.
  Ping = 4,
  Pong = 5,
  // Leader: our call goes out on the new connection now; move over.
  Switch = 6,
  // Other side: moved over.
  Done = 7,
  // The new connection broke soon after the move: back to the old one.
  Back = 8,
  // Give the attempt up (no direct path, or the call changed meanwhile).
  Abort = 9,
}

export type MoveSignal = { t: ControlType.Move; step: MoveStep; id: string; sdp?: string; kinds?: TrackKind[] };

// Replacing the shared mailbox secret, over the encrypted direct connection (never through relays):
// rotate (new secret) -> rotate-ack -> rotate-done.
export type RotateSignal = {
  t: ControlType.Rotate | ControlType.RotateAck | ControlType.RotateDone;
  secret: string;
};

// When the connection opens or our profile changes, we send the hashes of its two parts ('' for none): the picture,
// and the phone and description together. For each part that differs from what they have, they ask by its hash, and
// we send that part with the hashes again.
export type ProfileSignal =
  | { t: ControlType.Profile; pictureHash: string; infoHash: string; picture?: string; info?: ProfileInfo }
  | { t: ControlType.ProfileAsk; pictureHash?: string; infoHash?: string };

// A shared place, sent again until it is confirmed, in its latest state. For a live location this is
// its start: `live` is how long it still runs (ms; 0 once it ended), so the two devices' clocks needn't agree.
// Missing for a one-time location. `open`: shared until it is stopped, so each move runs it longer (see
// LIVE_OPEN_MS).
export type LocationSignal = {
  t: ControlType.Location;
  id: string;
  lat: number;
  lng: number;
  accuracy?: number;
  live?: number;
  open?: boolean;
  // Like a text's (see TextSignal).
  replyTo?: string;
  part?: ReplyPart;
  version?: number;
  forwarded?: true;
};

// A live location's new place, once its start was confirmed: never confirmed or sent again (the next one replaces a
// lost one). Also sent now and then while it stays put.
export type LocationMoveSignal = {
  t: ControlType.LocationMove;
  id: string;
  lat: number;
  lng: number;
  accuracy?: number;
};

// A live location stopped early, with its last place: sent again until it is confirmed.
export type LocationStopSignal = {
  t: ControlType.LocationStop;
  id: string;
  lat: number;
  lng: number;
  accuracy?: number;
};

// One of our files, sent on the control channel when its sending starts, before anything waits (reading, zipping,
// its fingerprint), so it takes its place among our texts and other files in the order we sent them: the receiver
// puts every message at the end of the chat as it comes (see handleControlMessage). Its bytes follow on a channel of
// their own (see FileStart), all files at once. Its batch's confirmation changes nothing: the file's own is the answer.
// Sent again with every try of it.
export type FileOfferSignal = {
  t: ControlType.FileOffer;
  id: string;
  name: string;
  size: number;
  mime: string;
  // A smaller copy of it is still being made: only its place among our messages is offered. Once it is made, it is
  // offered again, with the name, type and size it goes with.
  making?: true;
  // Voice and video messages.
  note?: MediaNote;
  // A picture's or video's own size (see Frame), so its place is as big before it comes.
  frame?: Frame;
  // Text sent with the file (see FileMessage), as it is now, and how many times it was edited (see Edits).
  caption?: string;
  edited?: number;
  // Like a text's (see TextSignal).
  replyTo?: string;
  part?: ReplyPart;
  version?: number;
  forwarded?: true;
};

// A file we offered won't come after all: we deleted it, its content is missing on this device, or it is too big
// for the TURN relay the connection goes through. The receiver removes what it showed of it (if it hasn't arrived
// whole); sent again later (Send again), it comes as new.
export type FileStopSignal = { t: ControlType.FileStop; id: string };

// Whether they may delete our messages from our device too (see SettingsState.letDelete): told as the connection opens
// and when we change it, never confirmed (the next connection tells it again).
export type LetDeleteSignal = { t: ControlType.LetDelete; on: boolean };

// A message deleted for everyone: their device deletes it too, as Delete for me does there (its replies become normal
// messages; a file stops coming and its content goes). It may be either side's, so `id` is in the receiver's terms (see
// toTheirId): ours always goes there, and the usual marker keeps a late copy out; theirs only if they let us, as it is
// set when it comes (see SettingsState.letDelete), and if they don't, it stays there and we aren't told. Sent again
// whenever a connection opens until it is confirmed (see DeletedMessage.tell).
export type DeleteSignal = { t: ControlType.Delete; id: string };

// One edit of one of our texts or captions (see Edits): edit number `v`, the changes from the one before it. Sent
// when it is made, and again, with every other one not confirmed yet, in order, whenever a connection opens. Their
// device makes each that follows the last one it made and skips those it made already; one that doesn't fit their copy
// is left out (only a bug or a cheating app makes one), and so is one whose message they don't have (it comes later as
// it is now, with its number, or they deleted it). `id` is ours, so it only ever names a message we wrote (see
// peerMessageId).
export type EditSignal = { t: ControlType.Edit; id: string; v: number; changes: EditChange[] };

// A message pinned or unpinned for everyone (see Pins): their device puts it in its shared pins or takes it out. It
// may be either side's, so `id` is in the receiver's terms (see toTheirId); a message they don't have is left alone.
// Sent again whenever a connection opens until it is confirmed (see Pins.sending).
export type PinSignal = { t: ControlType.Pin | ControlType.Unpin; id: string };

// Our reaction to a message (see Reactions): `e` is one emoji, or '' for none. It may be either side's message, so `id`
// is in the receiver's terms (see toTheirId); a message they don't have is left alone. Always our whole reaction, never
// a change. Sent again whenever a connection opens until it is confirmed (see Reactions.telling).
export type ReactSignal = { t: ControlType.React; id: string; e: string };

// Their messages we have seen, each named on its own: those seen while telling is off are never in one (see
// Chat.telling). `ids` are theirs, as they know them, so they only ever name messages they wrote, at most
// MAX_SEEN_IDS. Sent again whenever a connection opens until it is confirmed.
export type SeenSignal = { t: ControlType.Seen; ids: string[] };

// The whole chat deleted for everyone: their device deletes it too, theirs and ours, as Delete chat does there.
// `id` names this request, so a copy sent again after its confirmation was lost deletes nothing new (see
// Contact.clearedBy). Sent again whenever a connection opens until it is confirmed, before anything else (see
// Contact.clearChat).
export type ChatDeleteSignal = { t: ControlType.ChatDelete; id: string };

// A text. `replyTo`: the message it answers, as the receiver knows it (see ReplyLinks, toTheirId); `part`: the words
// of it answered, if only some (see ReplyPart), and its edit number then (`version`, see ReplyLinks). `forwarded`:
// passed on from another chat (see ForwardMark); only ever true. `edited`: how many times it was edited; `text` is as
// it is now (see Edits). Sent again whenever a connection opens until it is confirmed.
export type TextSignal = {
  t: ControlType.Text;
  text: string;
  id: string;
  edited?: number;
  replyTo?: string;
  part?: ReplyPart;
  version?: number;
  forwarded?: true;
};

// What changes the chat on their side, and so must arrive: it only ever goes in a batch (see sendKept).
export type KeptSignal =
  | TextSignal
  | LocationSignal
  | LocationStopSignal
  | FileOfferSignal
  | FileStopSignal
  | DeleteSignal
  | EditSignal
  | PinSignal
  | ReactSignal
  | SeenSignal
  | ChatDeleteSignal;

// Changes of the chat that go together, in order: one as it happens, or everything they haven't confirmed when a
// connection opens. `n` numbers it within the connection. They make every change, save the chat once and only then
// answer with one Ack for all of it (see receiveBatch): what we count as delivered is on their device for good. How
// each change went there isn't said: one that can't be made never could. Without an Ack before the connection closes,
// all of it goes again as the next one opens (see sendPending); copies do no harm.
export type BatchSignal = { t: ControlType.Batch; n: number; items: KeptSignal[] };

// Batch `n` arrived and is saved.
export type AckSignal = { t: ControlType.Ack; n: number };

// Everything sent over the control channel, as JSON.
export type ControlMessage =
  | BatchSignal
  | AckSignal
  | { t: ControlType.Sdp; description: RTCSessionDescriptionInit }
  | { t: ControlType.Ice; candidate: RTCIceCandidateInit }
  | CallSignal
  | RotateSignal
  | MoveSignal
  | ProfileSignal
  | LetDeleteSignal
  | LocationMoveSignal
  | { t: ControlType.Route; relay: boolean };

// First message of every file channel: which offered file its bytes are (see FileOfferSignal). Binary chunks follow.
export type FileStart = {
  id: string;
  // Sent zipped: this many bytes come, which unzip into the offered size (see packFile).
  packed?: number;
  // Its fingerprint (see fileOps): the sender waits for FILE_GO, FILE_HAVE or FILE_DONE before any bytes go. A file
  // whose bytes don't match it arrives damaged.
  hash: string;
};

// One direct connection, to a contact (key = contact id) or the manual one (key = MANUAL_KEY).
export type Session = {
  key: string;
  // Identifies the offer/answer pair that set this connection up.
  sid: string;
  // We sent the first offer.
  outgoing: boolean;
  peer: RTCPeerConnection;
  // The control channel: chat text and in-band signaling.
  channel: RTCDataChannel | null;
  // Perfect negotiation: the polite peer yields when both send offers at once.
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  remoteStream: MediaStream | null;
  senders: RTCRtpSender[];
  // In an audio call: the video sender added for sharing our screen, reused if we share again.
  screenSender: RTCRtpSender | null;
  // In a call: they don't look at our video now, so it isn't sent (see tuneSenders). Never shown to us.
  unwatched: boolean;
  // We closed it on purpose, so it shouldn't reconnect.
  closing: boolean;
  // The control channel opened at least once.
  opened: boolean;
  // Our offer as sent through relays, so it can be sent again (see receiveOffer).
  sentOffer: string | null;
  // Our offer/answer went out: addresses found from now on are sent separately (see relayCandidate).
  signaled: boolean;
  // Addresses waiting to go out together through relays, and the timer that sends them.
  lateCandidates: RTCIceCandidateInit[];
  lateTimer: number | null;
  // TURN servers the connection was set up with (see watchPaths).
  iceServers: RTCIceServer[];
  // How the open connection travels (null until it opens), and when we last looked for a new path.
  route: SessionRoute | null;
  // Whether our end of the path is the TURN relay, as we last told them (null: not told yet), and theirs, as they
  // told us. Their relay address can look like an ordinary one to us, so only they know for sure (see checkRoute).
  ourRelay: boolean | null;
  theirRelay: boolean;
  restartedAt: number;
  // We accepted a call: our camera/microphone go into the answer to the caller's next offer (see handleDescription),
  // so only one side ever offers and the two offers can't collide.
  attachOnOffer: boolean;
  // The path broke and we are looking for a new one (through the relays), since this time; null otherwise.
  rescueSince: number | null;
  // Moving the call to a new, direct connection (see store/thunks/move); null when not moving.
  move: Move | null;
  // Changes of the chat waiting to go in the next batch (see sendKept), the number of the last batch sent, and what
  // each one they haven't confirmed yet carried.
  outbox: KeptSignal[];
  lastBatch: number;
  unconfirmed: Map<number, KeptSignal[]>;
  // Adds a line to this conversation's connection log (Details), for troubleshooting.
  log: (text: string) => void;
};

// The parts of a session that belong to one RTCPeerConnection, swapped as a whole when a call moves.
export type Link = Pick<
  Session,
  'peer' | 'channel' | 'senders' | 'screenSender' | 'remoteStream' | 'iceServers' | 'ourRelay' | 'theirRelay'
>;

export enum MovePhase {
  Asking,
  Connecting,
  Testing,
  // The leader sends the call on both connections and waits for the other side to move over.
  Switching,
  // Moved: the old connection is kept for a while, idle, to go back to if the new one breaks.
  Holding,
}

export type Move = {
  id: string;
  phase: MovePhase;
  // The other connection: the new one until the call moves to it, then the old one.
  other: Link;
  // Our call's senders in pairs: [on the current connection, its place on the other one].
  pairs: [RTCRtpSender, RTCRtpSender][];
  // Their call's slots on the new connection, until the call moves.
  theirs: RTCRtpTransceiver[];
  // When the last ping was answered (leader, while testing).
  lastPong: number;
  timers: number[];
};
