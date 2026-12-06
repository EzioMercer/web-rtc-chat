import { createSlice, nanoid, type PayloadAction } from '@reduxjs/toolkit';
import { MARKER_MARGIN_MS, RESEND_MS } from '../../core/webrtc/config.ts';
import { countsAsUnread } from './countsAsUnread.ts';
import { messageIndex } from './messageIndex.ts';
import { needsCare } from './needsCare.ts';
import {
  type ChatState,
  FileError,
  type FileMessage,
  FileStatus,
  type GeoPoint,
  type LocationMessage,
  type Message,
  MessageAuthor,
  MessageKind,
  type TextMessage,
} from './types.ts';
import type { TextRef } from '../../core/i18n/types.ts';

const initialState: ChatState = {
  conversations: {},
  unread: {},
  waiting: {},
};

// Takes message `id` off its chat's waiting list.
const untrack = (state: ChatState, key: string, id: string) => {
  const list = state.waiting[key];
  const index = list?.indexOf(id) ?? -1;

  if (list && index >= 0) {
    list.splice(index, 1);

    if (!list.length) {
      delete state.waiting[key];
    }
  }
};

// Puts a message on its chat's waiting list, or takes it off, by whether it still needs something done (see
// needsCare). Every change to a message goes through here, so the list never misses one.
const track = (state: ChatState, key: string, message: Message, now = Date.now()) => {
  const listed = state.waiting[key]?.includes(message.id) ?? false;

  if (!needsCare(message, now)) {
    untrack(state, key, message.id);
  } else if (!listed) {
    (state.waiting[key] ??= []).push(message.id);
  }
};

type Linked = TextMessage | FileMessage | LocationMessage;

// Messages that can answer or be answered (a deleted one's marker, or a kind this version doesn't know, can't).
const linkable = (message: Message | undefined): message is Linked => message?.kind === MessageKind.Text
  || message?.kind === MessageKind.File || message?.kind === MessageKind.Location;

// A message about to join `list`: if it answers one, that one learns of it; if that one isn't here (deleted, or it
// never came), it joins as a normal message.
const linked = <T extends Message>(list: Message[], message: T): T => {
  if (!linkable(message) || message.replyTo === undefined) {
    return message;
  }

  const original = list.find(m => m.id === message.replyTo);

  if (!linkable(original) || original.id === message.id) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { replyTo, ...rest } = message;

    return rest as T;
  }

  if (!original.replies?.includes(message.id)) {
    original.replies = [...(original.replies ?? []), message.id];
  }

  return message;
};

// A message leaving `list`: its replies become normal messages, and the one it answers forgets it.
const unlink = (list: Message[], message: Message) => {
  if (!linkable(message)) {
    return;
  }

  const replies = new Set(message.replies);

  list.forEach((other) => {
    if (!linkable(other)) {
      return;
    }

    if (replies.has(other.id) && other.replyTo === message.id) {
      delete other.replyTo;
    }

    if (other.id === message.replyTo && other.replies) {
      other.replies = other.replies.filter(id => id !== message.id);

      if (!other.replies.length) {
        delete other.replies;
      }
    }
  });
};

const push = (state: ChatState, key: string, message: Message) => {
  const list = (state.conversations[key] ??= []);
  const added = linked(list, message);

  list.push(added);
  track(state, key, added);
};

// Puts a message where its time belongs. Only messages that waited (written while the connection was down) move
// up, and only past the few newer ones, so a live chat is never re-sorted.
const insertByTime = (state: ChatState, key: string, message: Message) => {
  const list = (state.conversations[key] ??= []);
  let index = list.length;

  while (index > 0 && list[index - 1].at > message.at) {
    index -= 1;
  }

  const added = linked(list, message);

  list.splice(index, 0, added);
  track(state, key, added);
};

const dropIfRead = (state: ChatState, key: string) => {
  const unread = state.unread[key];

  if (unread && unread.from === undefined && !unread.dot) {
    delete state.unread[key];
  }
};

const find = (state: ChatState, key: string, id: string): Message | undefined => {
  const list = state.conversations[key];

  return list?.[messageIndex(list, id)];
};

const findFile = (state: ChatState, key: string, id: string) => {
  const message = find(state, key, id);

  return message?.kind === MessageKind.File ? message : undefined;
};

const findLocation = (state: ChatState, key: string, id: string) => {
  const message = find(state, key, id);

  return message?.kind === MessageKind.Location ? message : undefined;
};

// A file changed: it may need nothing more (see track).
const changeFile = (state: ChatState, key: string, id: string, change: (file: FileMessage) => void) => {
  const file = findFile(state, key, id);

  if (file) {
    change(file);
    track(state, key, file);
  }
};

type Keyed<T> = { key: string } & T;

// When a marker for their deleted message can go: their last try (RESEND_MS after they wrote it) has passed. A live
// location's moves and stop need no marker: they only ever change a live location that is there.
const markerEnd = (message: Message, now: number) => Math.max(message.at + RESEND_MS, now) + MARKER_MARGIN_MS;

// A place without anything else a message has.
const placeOf = ({ lat, lng, accuracy }: GeoPoint): GeoPoint => ({
  lat,
  lng,
  ...(accuracy === undefined ? {} : { accuracy }),
});

// What changes on a location already in the chat: a live one moving, stopping, or its stop being confirmed.
type LocationChange = Partial<Pick<LocationMessage, 'lat' | 'lng' | 'accuracy' | 'liveUntil' | 'updatedAt'
  | 'stopUntil'>>;

const chatSlice = createSlice({
  name: 'chat',
  initialState,
  reducers: {
    // The app's own note in a chat ("Connection closed."), as a text key and values.
    addNotice: {
      reducer: (state, { payload }: PayloadAction<Keyed<{ message: TextMessage }>>) => {
        push(state, payload.key, payload.message);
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
            at: Date.now(),
          },
        },
      }),
    },
    // Their text, written `at` (already converted to our clock). `id` is theirs (see peerMessageId); `replyTo` is
    // in our chat's terms (see parseReplyTo).
    peerTextReceived: (
      state,
      { payload }: PayloadAction<Keyed<{ id: string; text: string; at: number; replyTo?: string }>>,
    ) => {
      const { key, id, text, at, replyTo } = payload;

      insertByTime(state, key, {
        kind: MessageKind.Text,
        id,
        from: MessageAuthor.Peer,
        text,
        at,
        ...(replyTo === undefined ? {} : { replyTo }),
      });
    },
    messageQueued: (state, { payload }: PayloadAction<Keyed<{ id: string; text: string; replyTo?: string }>>) => {
      const { key, id, text, replyTo } = payload;

      push(state, key, {
        kind: MessageKind.Text,
        id,
        from: MessageAuthor.Me,
        text,
        at: Date.now(),
        pending: true,
        ...(replyTo === undefined ? {} : { replyTo }),
      });
    },
    // The open connection took these (texts and locations of ours): they are on their way.
    messagesSent: (state, { payload }: PayloadAction<Keyed<{ ids: string[] }>>) => {
      payload.ids.forEach((id) => {
        const message = find(state, payload.key, id);

        if ((message?.kind === MessageKind.Text || message?.kind === MessageKind.Location) && message.pending) {
          message.sent = true;
          message.tried = true;
        }
      });
    },
    // The connection closed: what it took but they didn't confirm may not have arrived, so it waits again.
    // (Only ours not confirmed can have been taken: they are all on the waiting list.)
    connectionLost: (state, { payload }: PayloadAction<string>) => {
      state.waiting[payload]?.forEach((id) => {
        const message = find(state, payload, id);

        if ((message?.kind === MessageKind.Text || message?.kind === MessageKind.Location) && message.sent) {
          delete message.sent;
        }
      });
    },
    // `stop`: they confirm a live location's stop (a marker kept only to send it goes), not the message itself.
    messageDelivered: (state, { payload }: PayloadAction<Keyed<{ id: string; stop?: boolean }>>) => {
      const { key, id, stop } = payload;
      const list = state.conversations[key];
      const index = messageIndex(list, id);
      const message = list?.[index];

      if (!list || !message || message.from !== MessageAuthor.Me) {
        return;
      }

      if (stop && message.kind === MessageKind.Deleted && message.stop) {
        list.splice(index, 1);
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
    // Send again, after it was given up (see RESEND_MS): it goes to the end, as written now.
    messageMovedToEnd: (state, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
      const { key } = payload;
      const list = state.conversations[key];
      const index = messageIndex(list, payload.id);
      const message = list?.[index];

      if (!list || !message || message.from !== MessageAuthor.Me) {
        return;
      }

      list.splice(index, 1);
      untrack(state, key, message.id);

      if (message.kind === MessageKind.Text || message.kind === MessageKind.Location) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { sent, unsent, ...rest } = message;

        list.push({ ...rest, at: Date.now(), pending: true });
      } else if (message.kind === MessageKind.File) {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { error, ...rest } = message;

        list.push({ ...rest, at: Date.now(), status: FileStatus.Waiting, transferred: 0 });
      }

      track(state, key, list[list.length - 1]);
    },
    // Only what is on the waiting lists: ours that waited longer than RESEND_MS are no longer sent by themselves (a
    // live location that never got through ends: its moves would go nowhere), a stop past the time the other side
    // ends it anyway isn't sent any more, markers whose time is up go, and live locations that ended leave the list.
    messagesExpired: (state, { payload: now }: PayloadAction<number>) => {
      Object.entries(state.waiting).forEach(([key, ids]) => {
        const list = state.conversations[key];

        [...ids].forEach((id) => {
          const index = messageIndex(list, id);
          const message = list?.[index];
          const givenUp = message?.from === MessageAuthor.Me && message.at + RESEND_MS <= now;

          if (!list || !message) {
            untrack(state, key, id);

            return;
          }

          if (message.kind === MessageKind.Deleted && message.until <= now) {
            list.splice(index, 1);
            untrack(state, key, id);

            return;
          }

          if (givenUp && (message.kind === MessageKind.Text || message.kind === MessageKind.Location)
            && message.pending && !message.unsent) {
            message.unsent = true;
            delete message.sent;

            if (message.kind === MessageKind.Location && (message.liveUntil ?? 0) > now) {
              message.liveUntil = now;
            }
          } else if (givenUp && message.kind === MessageKind.File && message.status === FileStatus.Waiting) {
            message.status = FileStatus.Failed;
            message.error = FileError.NotSent;
          }

          if (message.kind === MessageKind.Location && (message.stopUntil ?? Infinity) <= now) {
            delete message.stopUntil;
          }

          track(state, key, message, now);
        });
      });
    },
    // Ours, waiting to be confirmed like a text.
    locationAdded: (state, { payload }: PayloadAction<Keyed<{ message: LocationMessage }>>) => {
      push(state, payload.key, payload.message);
    },
    // Theirs, put where its time belongs like a text. `id` is theirs (see peerMessageId).
    peerLocationReceived: (state, { payload }: PayloadAction<Keyed<{ message: LocationMessage }>>) => {
      insertByTime(state, payload.key, payload.message);
    },
    locationChanged: (state, { payload }: PayloadAction<Keyed<{ id: string; change: LocationChange }>>) => {
      const location = findLocation(state, payload.key, payload.id);

      if (location) {
        Object.assign(location, payload.change);
        track(state, payload.key, location);
      }
    },
    // Where its time belongs: ours at the end, theirs maybe earlier (it may have waited on their side), like a text.
    fileAdded: (state, { payload }: PayloadAction<Keyed<{ file: Omit<FileMessage, 'kind'> }>>) => {
      insertByTime(state, payload.key, { ...payload.file, kind: MessageKind.File });
    },
    // It goes again from the start: ours sent again, or theirs coming again after it broke.
    fileRestarted: (state, { payload }: PayloadAction<Keyed<{ id: string; packed?: number }>>) => {
      changeFile(state, payload.key, payload.id, (file) => {
        file.status = FileStatus.Transferring;
        file.transferred = 0;
        delete file.error;
        delete file.packed;

        if (payload.packed !== undefined) {
          file.packed = payload.packed;
        }
      });
    },
    // Ours: the connection broke during the transfer, so it goes again when one opens.
    fileWaiting: (state, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
      changeFile(state, payload.key, payload.id, (file) => {
        file.status = FileStatus.Waiting;
        file.transferred = 0;
        file.tried = true;
      });
    },
    fileProgress: (state, { payload }: PayloadAction<Keyed<{ id: string; transferred: number }>>) => {
      const file = findFile(state, payload.key, payload.id);

      if (file) {
        file.transferred = payload.transferred;
      }
    },
    // `url`: null for one of ours that is only saved (sent again after a reload): it opens from storage.
    fileCompleted: (state, { payload }: PayloadAction<Keyed<{ id: string; url: string | null }>>) => {
      changeFile(state, payload.key, payload.id, (file) => {
        file.url = payload.url;
        file.transferred = file.size;
        file.status = FileStatus.Done;
        delete file.tried;
      });
    },
    fileFailed: (state, { payload }: PayloadAction<Keyed<{ id: string; error?: FileError }>>) => {
      changeFile(state, payload.key, payload.id, (file) => {
        file.status = FileStatus.Failed;
        file.error = payload.error;
      });
    },
    // Deleted on this device only. Theirs leaves a marker for a while (see DeletedMessage); ours goes completely,
    // except a live location whose stop isn't confirmed yet: it waits to be sent until `stopUntil` (when the other
    // side ends it anyway). Its replies become normal messages, here only (see unlink).
    messageDeleted: (state, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
      const list = state.conversations[payload.key];
      const index = messageIndex(list, payload.id);
      const message = list?.[index];
      const now = Date.now();

      if (!list || !message || message.kind === MessageKind.Deleted) {
        return;
      }

      const { id, from, at } = message;
      const unread = state.unread[payload.key];

      unlink(list, message);

      // The first unread one is going: the next of theirs is the first now.
      if (unread?.from === id) {
        const next = list.slice(index + 1).find(countsAsUnread);

        if (next) {
          unread.from = next.id;
        } else {
          delete unread.from;
          dropIfRead(state, payload.key);
        }
      }

      if (from === MessageAuthor.Peer) {
        list[index] = { kind: MessageKind.Deleted, id, from, at, until: markerEnd(message, now) };
      } else if (message.kind === MessageKind.Location && (message.stopUntil ?? 0) > now) {
        const until = message.stopUntil ?? now;

        list[index] = { kind: MessageKind.Deleted, id, from, at, until, stop: placeOf(message) };
      } else {
        list.splice(index, 1);
        untrack(state, payload.key, id);

        return;
      }

      track(state, payload.key, list[index], now);
    },
    // Their message `id` came while its chat wasn't in view: unread from there on, unless an earlier one already is
    // (a message that waited can be put before the first unread one).
    unreadArrived: (state, { payload }: PayloadAction<Keyed<{ id: string }>>) => {
      const list = state.conversations[payload.key] ?? [];
      const unread = (state.unread[payload.key] ??= {});
      const first = unread.from === undefined ? -1 : list.findIndex(m => m.id === unread.from);
      const index = list.findIndex(m => m.id === payload.id);

      if (index >= 0 && (first < 0 || index < first)) {
        unread.from = payload.id;
      }
    },
    // Opened: no count and no dot.
    conversationRead: (state, { payload }: PayloadAction<string>) => {
      delete state.unread[payload];
    },
    // Marked as read without opening: these chats lose their count and dot. One chat from its menu, or every unread
    // one at once.
    chatsRead: (state, { payload }: PayloadAction<string[]>) => {
      for (const key of payload) {
        delete state.unread[key];
      }
    },
    // The open chat came into view again (the tab was hidden): what came meanwhile is seen. A dot stays: only
    // opening the chat or marking it as read takes it away.
    unreadSeen: (state, { payload }: PayloadAction<string>) => {
      delete state.unread[payload]?.from;
      dropIfRead(state, payload);
    },
    // Marked as unread by hand: a dot, without a count.
    markedUnread: (state, { payload }: PayloadAction<string>) => {
      (state.unread[payload] ??= {}).dot = true;
    },
    // The saved chats, after unlocking or restoring a backup. Replaces what was in memory.
    historyLoaded: (state, { payload }: PayloadAction<ChatState>) => {
      state.conversations = payload.conversations;
      state.unread = payload.unread;
      state.waiting = payload.waiting;
    },
    conversationCleared: (state, { payload }: PayloadAction<string>) => {
      delete state.conversations[payload];
      delete state.unread[payload];
      delete state.waiting[payload];
    },
  },
});

export const {
  addNotice,
  peerTextReceived,
  messageQueued,
  messagesSent,
  connectionLost,
  messageDelivered,
  messageMovedToEnd,
  messagesExpired,
  locationAdded,
  peerLocationReceived,
  locationChanged,
  fileAdded,
  fileRestarted,
  fileWaiting,
  fileProgress,
  fileCompleted,
  fileFailed,
  messageDeleted,
  unreadArrived,
  conversationRead,
  chatsRead,
  unreadSeen,
  markedUnread,
  historyLoaded,
  conversationCleared,
} = chatSlice.actions;

export const chatReducer = chatSlice.reducer;
