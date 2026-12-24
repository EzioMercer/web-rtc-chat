import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { type Chat, type ChatState, MessageAuthor, MessageKind, type Pins } from '../../core/chat/types.ts';
import { changePins } from './changePins.ts';
import type { Keyed } from './Keyed.ts';

// `ids` with `id` in it.
const added = (ids: string[] | undefined, id: string) => (ids?.includes(id) ? ids : [...ids ?? [], id]);

// A change of the shared pins to send: it replaces the one waiting for the same message, so only the last goes.
const queue = (pins: Pins, id: string, on: boolean) => {
  pins.sending = [...pins.sending?.filter(change => change.id !== id) ?? [], { id, on }];
};

// A message there to pin: one in the chat, not a marker or the app's own note.
const pinnable = (chat: Chat | undefined, id: string): chat is Chat => {
  const message = messageById(chat?.messages, id);

  return message !== undefined && message.kind !== MessageKind.Deleted && message.from !== MessageAuthor.System;
};

// Pinning and unpinning (see Pins): ours, on this device or for everyone, and theirs for everyone, which only ever
// changes the shared list.
export const pinReducers = {
  // Pinned on this device (`mine`), or for everyone (`shared`, and the change waits to be sent). Which messages may be
  // pinned how is checked where it is offered (see pinReach).
  messagePinned: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; everyone: boolean }>>) => {
    const { key, id, everyone } = payload;
    const chat = state[key];

    if (!pinnable(chat, id)) {
      return;
    }

    changePins(chat, (pins) => {
      if (everyone) {
        pins.shared = added(pins.shared, id);
        queue(pins, id, true);
      } else {
        pins.mine = added(pins.mine, id);
      }
    });
  },
  // Unpinned: out of both lists here; `everyone`: the change waits to be sent too, so it goes from their shared list.
  messageUnpinned: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; everyone: boolean }>>) => {
    const { key, id, everyone } = payload;

    if (!state[key]) {
      return;
    }

    changePins(state[key], (pins) => {
      pins.mine = pins.mine?.filter(pinned => pinned !== id);
      pins.shared = pins.shared?.filter(pinned => pinned !== id);

      if (everyone) {
        queue(pins, id, false);
      }
    });
  },
  // They pinned (`on`) or unpinned a message for everyone: only our shared list changes. One we don't have, a marker
  // or the app's own note isn't pinned.
  peerPinned: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; on: boolean }>>) => {
    const { key, id, on } = payload;
    const chat = state[key];

    if (!chat || (on && !pinnable(chat, id))) {
      return;
    }

    changePins(chat, (pins) => {
      pins.shared = on ? added(pins.shared, id) : pins.shared?.filter(pinned => pinned !== id);
    });
  },
};
