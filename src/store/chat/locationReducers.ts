import type { PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../../core/chat/messageById.ts';
import { type ChatState, type LocationMessage, MessageKind } from '../../core/chat/types.ts';
import { insertByTime } from './insertByTime.ts';
import type { Keyed } from './Keyed.ts';
import { pushMessage } from './pushMessage.ts';
import { track } from './track.ts';

// What changes on a location already in the chat: a live one moving, stopping, or its stop being confirmed.
type LocationChange = Partial<Pick<LocationMessage, 'lat' | 'lng' | 'accuracy' | 'liveUntil' | 'updatedAt'
  | 'stopUntil'>>;

// Locations: ours and theirs added, and a live one moving, stopping or its stop confirmed.
export const locationReducers = {
  // Ours, waiting to be confirmed like a text.
  locationAdded: (state: ChatState, { payload }: PayloadAction<Keyed<{ message: LocationMessage }>>) => {
    pushMessage(state, payload.key, payload.message);
  },
  // Theirs, put where its time belongs like a text. `id` is theirs (see peerMessageId).
  peerLocationReceived: (state: ChatState, { payload }: PayloadAction<Keyed<{ message: LocationMessage }>>) => {
    insertByTime(state, payload.key, payload.message);
  },
  locationChanged: (state: ChatState, { payload }: PayloadAction<Keyed<{ id: string; change: LocationChange }>>) => {
    const location = messageById(state.conversations[payload.key], payload.id);

    if (location?.kind === MessageKind.Location) {
      Object.assign(location, payload.change);
      track(state, payload.key, location);
    }
  },
};
