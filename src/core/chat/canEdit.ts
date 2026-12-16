import { type Message, MessageAuthor, MessageKind } from './types.ts';

// Whether a message's words can be edited (see Edits): our own text, or the caption of our file that has one (a
// caption is never added or removed by an edit; voice and video messages have none). Not one shown as forwarded: those
// words are someone else's. What we can't send to (a blocked contact) is checked where it is offered.
export const canEdit = (message: Message | undefined): boolean => {
  if (message?.from !== MessageAuthor.Me) {
    return false;
  }

  switch (message.kind) {
    case MessageKind.Text:
      return !message.notice && !message.forwarded;
    case MessageKind.File:
      return message.caption !== undefined && !message.note && !message.forwarded;
    default:
      return false;
  }
};
