import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import { type ChatState, FileStatus, MessageAuthor, MessageKind } from '../../core/chat/types.ts';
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
const ourMessage = (state: ChatState, key: string, id: string) => {
  const index = messageIndex(state.conversations[key], id);
  const message = state.conversations[key]?.[index];

  return message?.from === MessageAuthor.Me ? { message, index } : null;
};

// The marker of ours kept only to send this: it did, so it goes.
const markerDone = (state: ChatState, key: string, id: string, index: number) => {
  removeMessage(state, key, index);
  untrack(state, key, id);
};

const delivered = (state: ChatState, key: string, signal: KeptSignal) => {
  switch (signal.t) {
    case ControlType.Text:
    case ControlType.Location: {
      const message = ourMessage(state, key, signal.id)?.message;

      if (message?.kind === MessageKind.Text || message?.kind === MessageKind.Location) {
        delete message.pending;
        delete message.sent;
        delete message.tried;
        track(state, key, message);
      }

      break;
    }
    case ControlType.Edit: {
      const message = ourMessage(state, key, signal.id)?.message;

      // Edits are made in order, so those before it are there too.
      if (message?.kind === MessageKind.Text || message?.kind === MessageKind.File) {
        const edits = message.edits?.filter(step => step.v > signal.v);

        if (edits?.length) {
          message.edits = edits;
        } else {
          delete message.edits;
        }

        track(state, key, message);
      }

      break;
    }
    case ControlType.LocationStop: {
      const found = ourMessage(state, key, signal.id);

      if (found?.message.kind === MessageKind.Location) {
        delete found.message.stopUntil;
        track(state, key, found.message);
      } else if (found?.message.kind === MessageKind.Deleted && found.message.stop) {
        markerDone(state, key, signal.id, found.index);
      }

      break;
    }
    // A file has a confirmation of its own. One that failed since shows there from now on: it still has to be taken
    // back, whatever stop of an earlier try they confirmed meanwhile.
    case ControlType.FileOffer: {
      const message = ourMessage(state, key, signal.id)?.message;

      if (message?.kind === MessageKind.File && message.status === FileStatus.Failed) {
        message.withdraw = true;
        track(state, key, message);
      }

      break;
    }
    case ControlType.FileStop: {
      const found = ourMessage(state, key, signal.id);

      if (found?.message.kind === MessageKind.File) {
        delete found.message.withdraw;
        track(state, key, found.message);
      } else if (found?.message.kind === MessageKind.Deleted && found.message.withdraw) {
        markerDone(state, key, signal.id, found.index);
      }

      break;
    }
    case ControlType.Delete: {
      const found = ourMessage(state, key, signal.id);

      if (found?.message.kind === MessageKind.Deleted && found.message.tell) {
        markerDone(state, key, signal.id, found.index);
      }

      break;
    }
    case ControlType.Pin:
    case ControlType.Unpin: {
      const id = toTheirId(signal.id);
      const on = signal.t === ControlType.Pin;

      // Another change of ours may have replaced it meanwhile: that one still goes.
      if (state.pins[key]?.sending?.some(change => change.id === id && change.on === on)) {
        changePins(state, key, (pins) => {
          pins.sending = pins.sending?.filter(change => change.id !== id);
        });
      }

      break;
    }
    case ControlType.React: {
      const message = messageById(state.conversations[key], toTheirId(signal.id));

      // Changed again meanwhile: the new one still goes.
      if (linkable(message) && message.reactions?.telling && (message.reactions.mine ?? '') === signal.e) {
        changeReactions(message, (reactions) => {
          delete reactions.telling;
        });
        track(state, key, message);
      }

      break;
    }
    case ControlType.Seen: {
      const told = new Set(signal.ids.map(toTheirId));
      const left = state.telling[key]?.filter(id => !told.has(id));

      if (left?.length) {
        state.telling[key] = left;
      } else {
        delete state.telling[key];
      }

      break;
    }
    // A whole chat's is handled with the contact (see batchConfirmed).
    default:
      break;
  }
};

// They confirmed a batch of ours (see BatchSignal): each change it carried stops going, as it was when it went. The
// ids of pins, reactions and seen messages are in their terms (see toTheirId).
export const changesDeliveredReducer = (
  state: ChatState,
  { payload }: PayloadAction<Keyed<{ signals: KeptSignal[] }>>,
) => {
  payload.signals.forEach(signal => delivered(state, payload.key, signal));
};
