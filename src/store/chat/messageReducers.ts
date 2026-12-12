import { nanoid, type PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { messageIndex } from '../../core/chat/messageIndex.ts';
import {
  type ChatState,
  FileError,
  FileStatus,
  MessageAuthor,
  MessageKind,
  type TextMessage,
} from '../../core/chat/types.ts';
import type { TextRef } from '../../core/i18n/types.ts';
import { RESEND_MS } from '../../core/webrtc/config.ts';
import type { Keyed } from './Keyed.ts';
import { markerEnd } from './markerEnd.ts';
import { moveUnreadPast } from './moveUnreadPast.ts';
import { placeOf } from './placeOf.ts';
import { pushMessage } from './pushMessage.ts';
import { removeMessage } from './removeMessage.ts';
import { track } from './track.ts';
import { unlink } from './unlink.ts';
import { untrack } from './untrack.ts';
import { now } from '../../core/time/now.ts';
import { stamp } from '../../core/time/stamp.ts';
import type { Stamp } from '../../core/time/types.ts';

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
    prepare: ({ key, id, text, replyTo }: Keyed<{ id: string; text: string; replyTo?: string }>) => ({
      payload: {
        key,
        message: {
          kind: MessageKind.Text as const,
          id,
          from: MessageAuthor.Peer,
          text,
          ...stamp(),
          ...(replyTo === undefined ? {} : { replyTo }),
        },
      },
    }),
  },
  messageQueued: {
    reducer: (state: ChatState, { payload }: PayloadAction<Keyed<{ message: TextMessage }>>) => {
      pushMessage(state, payload.key, payload.message);
    },
    prepare: ({ key, id, text, replyTo }: Keyed<{ id: string; text: string; replyTo?: string }>) => ({
      payload: {
        key,
        message: {
          kind: MessageKind.Text as const,
          id,
          from: MessageAuthor.Me,
          text,
          ...stamp(),
          pending: true,
          ...(replyTo === undefined ? {} : { replyTo }),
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
  // `stop`: they confirm a live location's stop (a marker kept only to send it goes), not the message itself.
  messageDelivered: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; stop?: boolean }>>) => {
    const { key, id, stop } = payload;
    const list = state.conversations[key];
    const index = messageIndex(list, id);
    const message = list?.[index];

    if (!list || !message || message.from !== MessageAuthor.Me) {
      return;
    }

    if (stop && message.kind === MessageKind.Deleted && message.stop) {
      removeMessage(state, key, index);
      untrack(state, key, id);

      return;
    }

    if (stop && message.kind === MessageKind.Location) {
      delete message.stopUntil;
    } else if (!stop && (message.kind === MessageKind.Text || message.kind === MessageKind.Location)) {
      delete message.pending;
      delete message.sent;
      delete message.tried;
      delete message.unsent;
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
        const { sent, unsent, unsure, ...rest } = message;

        pushMessage(state, key, { ...rest, ...payload.stamp, pending: true });
      } else if (message.kind === MessageKind.File) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { error, unsure, ...rest } = message;

        pushMessage(state, key, { ...rest, ...payload.stamp, status: FileStatus.Waiting, transferred: 0 });
      }
    },
    prepare: ({ key, id }: Keyed<{ id: string }>) => ({ payload: { key, id, stamp: stamp() } }),
  },
  // Only what is on the waiting lists: ours that waited longer than RESEND_MS are no longer sent by themselves (a
  // live location that never got through ends: its moves would go nowhere), a stop past the time the other side
  // ends it anyway isn't sent any more, markers whose time is up go, and live locations that ended leave the list.
  messagesExpired: (state: ChatState, { payload: time }: PayloadAction<number>) => {
    Object.entries(state.waiting).forEach(([key, ids]) => {
      const list = state.conversations[key];

      [...ids].forEach((id) => {
        const index = messageIndex(list, id);
        const message = list?.[index];
        const givenUp = message?.from === MessageAuthor.Me && message.at + RESEND_MS <= time;

        if (!list || !message) {
          untrack(state, key, id);

          return;
        }

        if (message.kind === MessageKind.Deleted && message.until <= time) {
          removeMessage(state, key, index);
          untrack(state, key, id);

          return;
        }

        if (givenUp && (message.kind === MessageKind.Text || message.kind === MessageKind.Location)
          && message.pending && !message.unsent) {
          message.unsent = true;
          delete message.sent;

          if (message.kind === MessageKind.Location && (message.liveUntil ?? 0) > time) {
            message.liveUntil = time;
          }
        } else if (givenUp && message.kind === MessageKind.File && message.status === FileStatus.Waiting) {
          message.status = FileStatus.Failed;
          message.error = FileError.NotSent;
        }

        if (message.kind === MessageKind.Location && (message.stopUntil ?? Infinity) <= time) {
          delete message.stopUntil;
        }

        track(state, key, message, time);
      });
    });
  },
  // Deleted on this device only. Theirs leaves a marker for a while (see DeletedMessage); ours goes completely,
  // except a live location whose stop isn't confirmed yet: it waits to be sent until `stopUntil` (when the other
  // side ends it anyway). Its replies become normal messages, here only (see unlink).
  messageDeleted: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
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

    if (from === MessageAuthor.Peer) {
      list[index] = { kind: MessageKind.Deleted, id, from, ...timed, until: markerEnd(message, time) };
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
