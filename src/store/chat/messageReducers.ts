import { nanoid, type PayloadAction } from '@reduxjs/toolkit';
import { NOTES_KEY } from '../../core/chat/config.ts';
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
import type { Answer } from '../../core/chat/Answer.ts';
import { answerOf } from '../../core/chat/answerOf.ts';
import type { Keyed } from './Keyed.ts';
import { chatIn } from './chatIn.ts';
import { forgetPin } from './forgetPin.ts';
import { moveUnreadPast } from './moveUnreadPast.ts';
import { markerLeft } from './markerLeft.ts';
import { pushMessage } from './pushMessage.ts';
import { removeMessage } from './removeMessage.ts';
import { track } from './track.ts';
import { unlink } from './unlink.ts';
import { untrack } from './untrack.ts';
import { now } from '../../core/time/now.ts';
import { stamp } from '../../core/time/stamp.ts';
import type { Stamp } from '../../core/time/types.ts';

// A text joining a chat, ours or theirs; theirs says how many times it was edited (see Edits).
type NewText = ForwardMark & Answer & { id: string; text: string; edited?: number };

// What happens to messages of any kind: added, on their way, sent again, given up, deleted. (Confirmed: see
// changesDeliveredReducer.)
export const messageReducers = {
  // The app's own note in a chat ("Connection closed."), as a text key and values.
  addNotice: {
    reducer: (state: ChatState, { payload }: PayloadAction<Keyed<{ message: TextMessage }>>) => {
      pushMessage(chatIn(state, payload.key), payload.message);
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
      pushMessage(chatIn(state, payload.key), payload.message);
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
  // Ours, waiting to be confirmed; one in Notes waits for nothing.
  messageQueued: {
    reducer: (state: ChatState, { payload }: PayloadAction<Keyed<{ message: TextMessage }>>) => {
      pushMessage(chatIn(state, payload.key), payload.message);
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
          ...(key === NOTES_KEY ? {} : { pending: true }),
          ...answerOf({ replyTo, part, version }),
          ...forwardedField({ forwarded }),
        },
      },
    }),
  },
  // The open connection took these (texts and locations of ours): they are on their way.
  messagesSent: (state: ChatState, { payload }: PayloadAction<Keyed<{ ids: string[] }>>) => {
    payload.ids.forEach((id) => {
      const message = messageById(state[payload.key]?.messages, id);

      if ((message?.kind === MessageKind.Text || message?.kind === MessageKind.Location) && message.pending) {
        message.sent = true;
        message.tried = true;
      }
    });
  },
  // The connection closed: what it took but they didn't confirm may not have arrived, so it waits again. A file only
  // offered waits too: nobody else says so while its smaller copy is being made (one being sent, see uploadFile).
  // (Only ours not confirmed can have been taken: they are all on the waiting list.)
  connectionLost: (state: ChatState, { payload }: PayloadAction<string>) => {
    const chat = state[payload];

    chat?.waiting.forEach((id) => {
      const message = messageById(chat.messages, id);

      if ((message?.kind === MessageKind.Text || message?.kind === MessageKind.Location) && message.sent) {
        delete message.sent;
      }

      if (message?.kind === MessageKind.File && message.queued) {
        message.status = FileStatus.Waiting;
        message.tried = true;
        delete message.queued;
      }
    });
  },
  // Send again, after it was given up: it goes to the end, as written now.
  messageMovedToEnd: {
    reducer: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; stamp: Stamp }>>) => {
      const chat = state[payload.key];
      const index = messageIndex(chat?.messages, payload.id);
      const message = chat?.messages[index];

      if (message?.from !== MessageAuthor.Me) {
        return;
      }

      removeMessage(chat, index);
      untrack(chat, message.id);

      if (message.kind === MessageKind.Text || message.kind === MessageKind.Location) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { sent, seen, unsure, ...rest } = message;

        pushMessage(chat, { ...rest, ...payload.stamp, pending: true });
      } else if (message.kind === MessageKind.File) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { error, seen, unsure, ...rest } = message;

        pushMessage(chat, { ...rest, ...payload.stamp, status: FileStatus.Waiting, transferred: 0 });
      }
    },
    prepare: ({ key, id }: Keyed<{ id: string }>) => ({ payload: { key, id, stamp: stamp() } }),
  },
  // Only what is on the waiting lists, as time passes: a stop past the time the other side ends it anyway isn't sent
  // any more (and our marker kept only for it goes), and live locations that ended leave the list.
  messagesExpired: (state: ChatState, { payload: time }: PayloadAction<number>) => {
    Object.values(state).forEach((chat) => {
      [...chat.waiting].forEach((id) => {
        const index = messageIndex(chat.messages, id);
        const message = chat.messages[index];

        if (!message) {
          untrack(chat, id);

          return;
        }

        if (message.kind === MessageKind.Deleted && message.until !== undefined && message.until <= time) {
          removeMessage(chat, index);
          untrack(chat, id);

          return;
        }

        if (message.kind === MessageKind.Location && (message.stopUntil ?? Infinity) <= time) {
          delete message.stopUntil;
        }

        track(chat, message, time);
      });
    });
  },
  // A connection has been open long enough to bring every copy of these messages of theirs (see MARKER_KEEP_MS):
  // the markers we kept for them go, but one whose delete for everyone they still have to confirm.
  markersPassed: (state: ChatState, { payload }: PayloadAction<Keyed<{ ids: string[] }>>) => {
    const chat = state[payload.key];

    payload.ids.forEach((id) => {
      const index = messageIndex(chat?.messages, id);
      const marker = chat?.messages[index];

      if (marker?.kind === MessageKind.Deleted && marker.from === MessageAuthor.Peer && !marker.tell) {
        removeMessage(chat, index);
        untrack(chat, id);
      }
    });
  },
  // Deleted on this device, and with `everyone` on theirs too. Theirs leaves a marker for a while (see
  // DeletedMessage); ours goes completely, unless they must still hear of it (see markerLeft). Its replies become
  // normal messages here (see unlink), and it is no longer pinned here (see forgetPin).
  messageDeleted: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; everyone?: boolean }>>) => {
    const chat = state[payload.key];
    const index = messageIndex(chat?.messages, payload.id);
    const message = chat?.messages[index];
    const time = now();

    if (!message || message.kind === MessageKind.Deleted) {
      return;
    }

    const { id, from, at, unsure } = message;
    const marker = from === MessageAuthor.Peer
      ? {
          kind: MessageKind.Deleted as const,
          id,
          from,
          at,
          ...(unsure ? { unsure } : {}),
          ...(payload.everyone ? { tell: true as const } : {}),
        }
      : markerLeft(message, time, payload.everyone);

    unlink(chat.messages, message);
    forgetPin(chat, id);

    if (chat.unread.from === id) {
      moveUnreadPast(chat, index);
    }

    if (marker) {
      chat.messages[index] = marker;
      track(chat, marker, time);
    } else {
      removeMessage(chat, index);
      untrack(chat, id);
    }
  },
};
