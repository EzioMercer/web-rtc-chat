import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { type ChatState, MessageAuthor, MessageKind, type Pins } from '../../core/chat/types.ts';
import { changePins } from './changePins.ts';
import type { Keyed } from './Keyed.ts';

// `ids` with `id` in it.
const added = (ids: string[] | undefined, id: string) => (ids?.includes(id) ? ids : [...ids ?? [], id]);

// A change of the shared pins to send: it replaces the one waiting for the same message, so only the last goes.
const queue = (pins: Pins, id: string, on: boolean) => {
  pins.sending = [...pins.sending?.filter(change => change.id !== id) ?? [], { id, on }];
};

// A message there to pin: one in the chat, not a marker or the app's own note.
const pinnable = (state: ChatState, key: string, id: string) => {
  const message = messageById(state.conversations[key], id);

  return message !== undefined && message.kind !== MessageKind.Deleted && message.from !== MessageAuthor.System;
};

// Pinning and unpinning (see Pins): ours, on this device or for everyone, and theirs for everyone, which only ever
// changes the shared list.
export const pinReducers = {
  // Pinned on this device (`mine`), or for everyone (`shared`, and the change waits to be sent). Which messages may be
  // pinned how is checked where it is offered (see pinReach).
  messagePinned: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; everyone: boolean }>>) => {
    const { key, id, everyone } = payload;

    if (!pinnable(state, key, id)) {
      return;
    }

    changePins(state, key, (pins) => {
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

    changePins(state, key, (pins) => {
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

    if (on && !pinnable(state, key, id)) {
      return;
    }

    changePins(state, key, (pins) => {
      pins.shared = on ? added(pins.shared, id) : pins.shared?.filter(pinned => pinned !== id);
    });
  },
  // They confirmed a change of ours (see AckOf.Pin): it stops going, unless another one replaced it meanwhile.
  pinDelivered: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; on: boolean }>>) => {
    const { key, id, on } = payload;

    if (!state.pins[key]?.sending?.some(change => change.id === id && change.on === on)) {
      return;
    }

    changePins(state, key, (pins) => {
      pins.sending = pins.sending?.filter(change => change.id !== id);
    });
  },
};
