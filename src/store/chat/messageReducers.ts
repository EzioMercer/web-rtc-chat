import { nanoid, type PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import { forwardedField } from '../../core/chat/forwardedField.ts';
import {
  type ChatState,
  type ForwardMark,
  FileStatus,
  MessageAuthor,
  MessageKind,
  type TextMessage,
} from '../../core/chat/types.ts';
import type { TextRef } from '../../core/i18n/types.ts';
import type { Answer } from './Answer.ts';
import { answerOf } from './answerOf.ts';
import type { Keyed } from './Keyed.ts';
import { forgetPin } from './forgetPin.ts';
import { moveUnreadPast } from './moveUnreadPast.ts';
import { placeOf } from './placeOf.ts';
import { pushMessage } from './pushMessage.ts';
import { removeMessage } from './removeMessage.ts';
import { track } from './track.ts';
import { unlink } from './unlink.ts';
import { untrack } from './untrack.ts';
import { now } from '../../core/time/now.ts';
import { AckOf } from '../../core/webrtc/types.ts';
import { stamp } from '../../core/time/stamp.ts';
import type { Stamp } from '../../core/time/types.ts';

// A text joining a chat, ours or theirs; theirs says how many times it was edited (see Edits).
type NewText = ForwardMark & Answer & { id: string; text: string; edited?: number };

// What happens to messages of any kind: added, on their way, confirmed, sent again, given up, deleted.
export const messageReducers = {
  // The app's own note in a chat ("Connection closed."), as a text key and values.
  addNotice: {
    reducer: (state: ChatState, { payload }: PayloadAction<Keyed<{ message: TextMessage }>>) => {
      pushMessage(state, payload.key, payload.message);
    },
    prepare: ({ key, notice }: Keyed<{ notice: TextRef }>) => ({
      payload: {
        key,
        message: {
          kind: MessageKind.Text as const,
          id: nanoid(),
          from: MessageAuthor.System,
          text: '',
          notice,
          ...stamp(),
        },
      },
    }),
  },
  // Their text, at the end, with the time it came. `id` is theirs (see peerMessageId); `replyTo` is in our chat's
  // terms (see parseReplyTo).
  peerTextReceived: {
    reducer: (state: ChatState, { payload }: PayloadAction<Keyed<{ message: TextMessage }>>) => {
      pushMessage(state, payload.key, payload.message);
    },
    prepare: ({ key, id, text, edited, replyTo, part, version, forwarded }: Keyed<NewText>) => ({
      payload: {
        key,
        message: {
          kind: MessageKind.Text as const,
          id,
          from: MessageAuthor.Peer,
          text,
          ...stamp(),
          ...(edited ? { edited, editedAt: now() } : {}),
          ...answerOf({ replyTo, part, version }),
          ...forwardedField({ forwarded }),
        },
      },
    }),
  },
  messageQueued: {
    reducer: (state: ChatState, { payload }: PayloadAction<Keyed<{ message: TextMessage }>>) => {
      pushMessage(state, payload.key, payload.message);
    },
    prepare: ({ key, id, text, replyTo, part, version, forwarded }: Keyed<NewText>) => ({
      payload: {
        key,
        message: {
          kind: MessageKind.Text as const,
          id,
          from: MessageAuthor.Me,
          text,
          ...stamp(),
          pending: true,
          ...answerOf({ replyTo, part, version }),
          ...forwardedField({ forwarded }),
        },
      },
    }),
  },
  // The open connection took these (texts and locations of ours): they are on their way.
  messagesSent: (state: ChatState, { payload }: PayloadAction<Keyed<{ ids: string[] }>>) => {
    payload.ids.forEach((id) => {
      const message = messageById(state.conversations[payload.key], id);

      if ((message?.kind === MessageKind.Text || message?.kind === MessageKind.Location) && message.pending) {
        message.sent = true;
        message.tried = true;
      }
    });
  },
  // The connection closed: what it took but they didn't confirm may not have arrived, so it waits again.
  // (Only ours not confirmed can have been taken: they are all on the waiting list.)
  connectionLost: (state: ChatState, { payload }: PayloadAction<string>) => {
    state.waiting[payload]?.forEach((id) => {
      const message = messageById(state.conversations[payload], id);

      if ((message?.kind === MessageKind.Text || message?.kind === MessageKind.Location) && message.sent) {
        delete message.sent;
      }
    });
  },
  // `of`: what they confirm (see AckOf): the message (when missing), a live location's stop (a marker kept only to send
  // it goes), or that they deleted one deleted for everyone (its marker goes). A whole chat's is handled with the
  // contact.
  // `v`: for edits, the last one they reached (see EditStep): those up to it are dropped.
  messageDelivered: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; of?: AckOf; v?: number }>>) => {
    const { key, id, of = AckOf.Message, v = 0 } = payload;
    const list = state.conversations[key];
    const index = messageIndex(list, id);
    const message = list?.[index];

    if (!list || !message || message.from !== MessageAuthor.Me) {
      return;
    }

    if (message.kind === MessageKind.Deleted) {
      if ((of === AckOf.Stop && message.stop) || (of === AckOf.Delete && message.tell)) {
        removeMessage(state, key, index);
        untrack(state, key, id);
      }

      return;
    }

    if (of === AckOf.Edit && (message.kind === MessageKind.Text || message.kind === MessageKind.File)) {
      const edits = message.edits?.filter(step => step.v > v);

      if (edits?.length) {
        message.edits = edits;
      } else {
        delete message.edits;
      }
    } else if (of === AckOf.Stop && message.kind === MessageKind.Location) {
      delete message.stopUntil;
    } else if (of === AckOf.Message && (message.kind === MessageKind.Text || message.kind === MessageKind.Location)) {
      delete message.pending;
      delete message.sent;
      delete message.tried;
    }

    track(state, key, message);
  },
  // Send again, after it was given up: it goes to the end, as written now.
  messageMovedToEnd: {
    reducer: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; stamp: Stamp }>>) => {
      const { key } = payload;
      const list = state.conversations[key];
      const index = messageIndex(list, payload.id);
      const message = list?.[index];

      if (!list || !message || message.from !== MessageAuthor.Me) {
        return;
      }

      removeMessage(state, key, index);
      untrack(state, key, message.id);

      if (message.kind === MessageKind.Text || message.kind === MessageKind.Location) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { sent, unsure, ...rest } = message;

        pushMessage(state, key, { ...rest, ...payload.stamp, pending: true });
      } else if (message.kind === MessageKind.File) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { error, unsure, ...rest } = message;

        pushMessage(state, key, { ...rest, ...payload.stamp, status: FileStatus.Waiting, transferred: 0 });
      }
    },
    prepare: ({ key, id }: Keyed<{ id: string }>) => ({ payload: { key, id, stamp: stamp() } }),
  },
  // Only what is on the waiting lists, as time passes: a stop past the time the other side ends it anyway isn't sent
  // any more (and our marker kept only for it goes), and live locations that ended leave the list.
  messagesExpired: (state: ChatState, { payload: time }: PayloadAction<number>) => {
    Object.entries(state.waiting).forEach(([key, ids]) => {
      const list = state.conversations[key];

      [...ids].forEach((id) => {
        const index = messageIndex(list, id);
        const message = list?.[index];

        if (!list || !message) {
          untrack(state, key, id);

          return;
        }

        if (message.kind === MessageKind.Deleted && message.until !== undefined && message.until <= time) {
          removeMessage(state, key, index);
          untrack(state, key, id);

          return;
        }

        if (message.kind === MessageKind.Location && (message.stopUntil ?? Infinity) <= time) {
          delete message.stopUntil;
        }

        track(state, key, message, time);
      });
    });
  },
  // A connection has been open long enough to bring every copy of these messages of theirs (see MARKER_KEEP_MS):
  // the markers we kept for them go.
  markersPassed: (state: ChatState, { payload }: PayloadAction<Keyed<{ ids: string[] }>>) => {
    const list = state.conversations[payload.key];

    payload.ids.forEach((id) => {
      const index = messageIndex(list, id);
      const marker = list?.[index];

      if (marker?.kind === MessageKind.Deleted && marker.from === MessageAuthor.Peer) {
        removeMessage(state, payload.key, index);
        untrack(state, payload.key, id);
      }
    });
  },
  // Deleted on this device. Theirs leaves a marker for a while (see DeletedMessage); ours goes completely, except a
  // live location whose stop isn't confirmed yet: it waits to be sent until `stopUntil` (when the other side ends it
  // anyway). `everyone`: ours deleted on their device too, so it leaves a marker until they confirm it (its live
  // location ends there with it, so no stop is needed). Its replies become normal messages here (see unlink), and it
  // is no longer pinned here (see forgetPin).
  messageDeleted: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; everyone?: boolean }>>) => {
    const list = state.conversations[payload.key];
    const index = messageIndex(list, payload.id);
    const message = list?.[index];
    const time = now();

    if (!list || !message || message.kind === MessageKind.Deleted) {
      return;
    }

    const { id, from, at, unsure } = message;
    const timed = { at, ...(unsure ? { unsure } : {}) };

    unlink(list, message);
    moveUnreadPast(state, payload.key, list, index);
    forgetPin(state, payload.key, id);

    if (from === MessageAuthor.Peer) {
      list[index] = { kind: MessageKind.Deleted, id, from, ...timed };
    } else if (from === MessageAuthor.Me && payload.everyone) {
      list[index] = { kind: MessageKind.Deleted, id, from, ...timed, tell: true };
    } else if (message.kind === MessageKind.Location && (message.stopUntil ?? 0) > time) {
      const until = message.stopUntil ?? time;

      list[index] = { kind: MessageKind.Deleted, id, from, ...timed, until, stop: placeOf(message) };
    } else {
      removeMessage(state, payload.key, index);
      untrack(state, payload.key, id);

      return;
    }

    track(state, payload.key, list[index], time);
  },
};
