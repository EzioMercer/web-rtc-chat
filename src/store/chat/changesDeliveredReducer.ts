import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import { type Chat, type ChatState, FileStatus, MessageAuthor, MessageKind } from '../../core/chat/types.ts';
import { ControlType, type KeptSignal } from '../../core/webrtc/types.ts';
import { changePins } from './changePins.ts';
import { changeReactions } from './changeReactions.ts';
import type { Keyed } from './Keyed.ts';
import { linkable } from './linkable.ts';
import { removeMessage } from './removeMessage.ts';
import { toTheirId } from '../../core/chat/toTheirId.ts';
import { track } from './track.ts';
import { untrack } from './untrack.ts';

// Our own message `id`, on the way or a marker, and its place.
const ourMessage = (chat: Chat, id: string) => {
  const index = messageIndex(chat.messages, id);
  const message = chat.messages[index];

  return message?.from === MessageAuthor.Me ? { message, index } : null;
};

// The marker of ours kept only to send this: it did, so it goes.
const markerDone = (chat: Chat, id: string, index: number) => {
  removeMessage(chat, index);
  untrack(chat, id);
};

const delivered = (chat: Chat, signal: KeptSignal) => {
  switch (signal.t) {
    case ControlType.Text:
    case ControlType.Location: {
      const message = ourMessage(chat, signal.id)?.message;

      if (message?.kind === MessageKind.Text || message?.kind === MessageKind.Location) {
        delete message.pending;
        delete message.sent;
        delete message.tried;
        track(chat, message);
      }

      break;
    }
    case ControlType.Edit: {
      const message = ourMessage(chat, signal.id)?.message;

      // Edits are made in order, so those before it are there too.
      if (message?.kind === MessageKind.Text || message?.kind === MessageKind.File) {
        const edits = message.edits?.filter(step => step.v > signal.v);

        if (edits?.length) {
          message.edits = edits;
        } else {
          delete message.edits;
        }

        track(chat, message);
      }

      break;
    }
    case ControlType.LocationStop: {
      const found = ourMessage(chat, signal.id);

      if (found?.message.kind === MessageKind.Location) {
        delete found.message.stopUntil;
        track(chat, found.message);
      } else if (found?.message.kind === MessageKind.Deleted && found.message.stop) {
        markerDone(chat, signal.id, found.index);
      }

      break;
    }
    // A file has a confirmation of its own. One that failed since shows there from now on: it still has to be taken
    // back, whatever stop of an earlier try they confirmed meanwhile.
    case ControlType.FileOffer: {
      const message = ourMessage(chat, signal.id)?.message;

      if (message?.kind === MessageKind.File && message.status === FileStatus.Failed) {
        message.withdraw = true;
        track(chat, message);
      }

      break;
    }
    case ControlType.FileStop: {
      const found = ourMessage(chat, signal.id);

      if (found?.message.kind === MessageKind.File) {
        delete found.message.withdraw;
        track(chat, found.message);
      } else if (found?.message.kind === MessageKind.Deleted && found.message.withdraw) {
        markerDone(chat, signal.id, found.index);
      }

      break;
    }
    case ControlType.Delete: {
      const id = toTheirId(signal.id);
      const index = messageIndex(chat.messages, id);
      const marker = chat.messages[index];

      if (marker?.kind === MessageKind.Deleted && marker.tell) {
        if (marker.from === MessageAuthor.Me) {
          markerDone(chat, id, index);
        } else {
          // Theirs still keeps a late copy out (see markersPassed).
          delete marker.tell;
        }
      }

      break;
    }
    case ControlType.Pin:
    case ControlType.Unpin: {
      const id = toTheirId(signal.id);
      const on = signal.t === ControlType.Pin;

      // Another change of ours may have replaced it meanwhile: that one still goes.
      if (chat.pins.sending?.some(change => change.id === id && change.on === on)) {
        changePins(chat, (pins) => {
          pins.sending = pins.sending?.filter(change => change.id !== id);
        });
      }

      break;
    }
    case ControlType.React: {
      const message = messageById(chat.messages, toTheirId(signal.id));

      // Changed again meanwhile: the new one still goes.
      if (linkable(message) && message.reactions?.telling && (message.reactions.mine ?? '') === signal.e) {
        changeReactions(message, (reactions) => {
          delete reactions.telling;
        });
        track(chat, message);
      }

      break;
    }
    case ControlType.Seen: {
      const told = new Set(signal.ids.map(toTheirId));

      if (chat.telling.some(id => told.has(id))) {
        chat.telling = chat.telling.filter(id => !told.has(id));
      }

      break;
    }
    // A whole chat's is written with the contact (see batchConfirmed).
    case ControlType.ChatDelete:
      break;
    default:
      signal satisfies never;
  }
};

// They confirmed a batch of ours (see BatchSignal): each change it carried stops going, as it was when it went. The
// ids of deletes, pins, reactions and seen messages are in their terms (see toTheirId).
export const changesDeliveredReducer = (
  state: ChatState,
  { payload }: PayloadAction<Keyed<{ signals: KeptSignal[] }>>,
) => {
  const chat = state[payload.key];

  if (chat) {
    payload.signals.forEach(signal => delivered(chat, signal));
  }
};
