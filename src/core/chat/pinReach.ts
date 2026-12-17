import { FileStatus, type Message, MessageAuthor, MessageKind, PinReach } from './types.ts';

// How far a message can be pinned (see Pins): for both sides only what the other side surely has, theirs or ours they
// confirmed (✓✓; a file of ours once it all arrived); ours on its way (✓) only on this device; ours that hasn't left or
// goes again (◷, ↻), the app's own notes and markers not at all. What we can't send to (a blocked contact) is checked
// where it is offered.
export const pinReach = (message: Message): PinReach => {
  if (message.kind === MessageKind.Deleted || message.from === MessageAuthor.System) {
    return PinReach.None;
  }

  if (message.from === MessageAuthor.Peer) {
    return PinReach.Everyone;
  }

  if (message.kind === MessageKind.File) {
    return message.status === FileStatus.Done
      ? PinReach.Everyone
      : message.status === FileStatus.Transferring ? PinReach.Me : PinReach.None;
  }

  if (!message.pending) {
    return PinReach.Everyone;
  }

  return message.sent ? PinReach.Me : PinReach.None;
};
