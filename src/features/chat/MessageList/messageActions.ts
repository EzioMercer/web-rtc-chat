import { canReply } from '../../../store/chat/canReply.ts';
import { FileStatus, type Message, MessageAuthor, MessageKind, PinReach, type Pins } from '../../../core/chat/types.ts';
import { MessageAction } from '../MessageMenu/MessageAction.ts';
import { spokenOf } from '../../../core/chat/spokenOf.ts';
import { wordsOf } from '../../../core/chat/wordsOf.ts';
import { canForward } from '../../../core/chat/canForward.ts';
import { hasContent } from '../../../core/chat/hasContent.ts';
import { canEdit } from '../../../core/chat/canEdit.ts';
import { pinReach } from '../../../core/chat/pinReach.ts';
import { ChatReach } from '../../../store/contacts/ChatReach.ts';

// Pin, or Unpin once it is pinned here (see Pins), and Pin for everyone for one pinned on this device only. Pinning
// goes only as far as pinReach allows, and only here where nothing goes to the other side (see reachOf).
const pinActions = (message: Message, pins: Pins | undefined, chat: ChatReach): MessageAction[] => {
  const reach = chat === ChatReach.Everyone ? pinReach(message) : Math.min(pinReach(message), PinReach.Me);
  const shared = pins?.shared?.includes(message.id) ?? false;

  if (shared || pins?.mine?.includes(message.id)) {
    return [MessageAction.Unpin, ...(!shared && reach === PinReach.Everyone ? [MessageAction.PinEveryone] : [])];
  }

  return reach === PinReach.None ? [] : [MessageAction.Pin];
};

// The menu of one message. Ours that never left can only be held back ("Don't send"); once a connection took it (it may
// have arrived), or for anything else, it is deleted, and can go from their device too (see deletesForEveryone). A file
// of ours that failed can be sent again, if there is something to send (see hasContent). Anything the other side has,
// or gets first, can be answered (see canReply), and our texts and captions edited (see canEdit; not a file that
// failed: it goes again as new); what is on this device can be forwarded (see canForward), from a blocked contact's
// chat too. A file whose content is on this device (theirs once it came, ours from when it was chosen) opens and
// downloads first; voice and video messages play. A text, a file's caption or what is said in a voice message, once it
// is written out (Show text, else Remove text; a video's captions are turned on in its player), can be copied. It can
// be pinned (see pinActions). Any message can start a selection of several (Select), before what holds it back, sends
// it again or deletes it.
const allActions = (message: Message, pins: Pins | undefined, chat: ChatReach): MessageAction[] => {
  const mine = message.from === MessageAuthor.Me;
  const file = message.kind === MessageKind.File ? message : null;
  const opens = file && !file.note && hasContent(file)
    ? [MessageAction.Open, MessageAction.Download]
    : [];
  const speaks = file?.note
    ? hasContent(file) ? [spokenOf(file) ? MessageAction.RemoveText : MessageAction.ShowText] : []
    : spokenOf(message) ? [MessageAction.RemoveCaptions] : [];
  const forwards = canForward(message) ? [MessageAction.Forward] : [];
  const edits = canEdit(message) ? [MessageAction.Edit] : [];
  const copies = [
    ...forwards,
    ...(wordsOf(message) ? [MessageAction.Copy] : []),
    ...speaks,
    ...pinActions(message, pins, chat),
    MessageAction.Select,
  ];
  // Then Reply, Edit, Forward, Copy text and Pin, where offered, and Select.
  const first = [
    ...opens,
    ...(canReply(message) ? [MessageAction.Reply] : []),
    ...edits,
    ...copies,
  ];
  const once = message.kind === MessageKind.Text
    || (message.kind === MessageKind.Location && message.liveUntil === undefined);

  if (mine && file && !file.tried && (file.status === FileStatus.Waiting || file.status === FileStatus.Transferring)) {
    return [...opens, ...edits, ...copies, MessageAction.DontSend];
  }

  if (mine && file?.status === FileStatus.Failed) {
    return [...opens, ...copies, ...(hasContent(file) ? [MessageAction.SendAgain] : []), MessageAction.Delete];
  }

  if (mine && once && message.pending && !message.sent && !message.tried) {
    return [...first, MessageAction.DontSend];
  }

  return [...first, MessageAction.Delete];
};

// Writes in the chat: one where nothing can be written now (a blocked contact's) offers it not.
const WRITES = new Set([MessageAction.Reply, MessageAction.Edit, MessageAction.SendAgain]);

// Needs a file's content: not offered while it is still to come from a backup (`awaited`, see isAwaited).
const READS = new Set([
  MessageAction.Open,
  MessageAction.Download,
  MessageAction.Forward,
  MessageAction.ShowText,
]);

export const messageActions = (message: Message, chat: ChatReach, pins?: Pins, awaited = false): MessageAction[] => (
  allActions(message, pins, chat)
    .filter(action => (chat !== ChatReach.Closed || !WRITES.has(action)) && (!awaited || !READS.has(action)))
);
