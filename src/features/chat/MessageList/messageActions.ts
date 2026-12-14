import { canReply } from '../../../store/chat/canReply.ts';
import { FileStatus, type Message, MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { MessageAction } from '../MessageMenu/MessageAction.ts';
import { textOf } from '../../../core/chat/textOf.ts';
import { canForward } from '../../../core/chat/canForward.ts';

// The menu of one message. Ours that never left can only be held back ("Don't send"); once a connection took it (it
// may have arrived), or for anything else, it is deleted on this device only, and ours also from their device (Delete
// for everyone, at any time). A file of ours that failed can be sent again.
// Anything the other side has, or gets first, can be answered (see canReply); what is on this device can be forwarded
// (see canForward), from a blocked contact's chat too. A file whose content is on this device (theirs once it came,
// ours from when it was chosen) opens and downloads first; voice and video messages play. A text, or a file's caption,
// can be copied.
const allActions = (message: Message): MessageAction[] => {
  const mine = message.from === MessageAuthor.Me;
  const file = message.kind === MessageKind.File ? message : null;
  const opens = file && !file.note && (mine || file.status === FileStatus.Done)
    ? [MessageAction.Open, MessageAction.Download]
    : [];
  const forwards = canForward(message) ? [MessageAction.Forward] : [];
  const copies = [...forwards, ...(textOf(message) === undefined ? [] : [MessageAction.Copy])];
  // Then Reply, Forward and Copy text, where offered.
  const first = [
    ...opens,
    ...(canReply(message) ? [MessageAction.Reply] : []),
    ...copies,
  ];
  const once = message.kind === MessageKind.Text
    || (message.kind === MessageKind.Location && message.liveUntil === undefined);

  if (mine && file && !file.tried && (file.status === FileStatus.Waiting || file.status === FileStatus.Transferring)) {
    return [...opens, ...copies, MessageAction.DontSend];
  }

  const deletes = mine ? [MessageAction.DeleteForMe, MessageAction.DeleteForEveryone] : [MessageAction.DeleteForMe];

  if (mine && file?.status === FileStatus.Failed) {
    return [...opens, ...copies, MessageAction.SendAgain, ...deletes];
  }

  if (mine && once && message.pending && !message.sent && !message.tried) {
    return [...first, MessageAction.DontSend];
  }

  return [...first, ...deletes];
};

// Needs the other side: what can't be sent now (a blocked contact) offers it not.
const NEEDS_THEM = new Set([MessageAction.Reply, MessageAction.SendAgain, MessageAction.DeleteForEveryone]);

export const messageActions = (message: Message, canSend: boolean): MessageAction[] => {
  const actions = allActions(message);

  return canSend ? actions : actions.filter(action => !NEEDS_THEM.has(action));
};
