import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Permission } from '../../core/privacy/types.ts';
import type { ProfileInfo } from '../../core/profile/types.ts';
import type { Contact, ContactsState } from '../../core/contacts/types.ts';

const initialState: ContactsState = {
  list: [],
};

// How many mailbox secrets we keep listening on while a rotation is in progress.
const MAX_SECRETS = 3;

const find = (state: ContactsState, id: string) => state.list.find(contact => contact.id === id);

const contactsSlice = createSlice({
  name: 'contacts',
  initialState,
  reducers: {
    contactsLoaded: (state, { payload }: PayloadAction<Contact[]>) => {
      state.list = payload;
    },
    contactAdded: (state, { payload }: PayloadAction<Contact>) => {
      state.list.push(payload);
    },
    contactReplaced: (state, { payload }: PayloadAction<{ id: string; contact: Contact }>) => {
      const index = state.list.findIndex(contact => contact.id === payload.id);

      if (index >= 0) {
        state.list[index] = payload.contact;
      }
    },
    contactRenamed: (state, { payload }: PayloadAction<{ id: string; name: string }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.name = payload.name;
      }
    },
    contactDeleted: (state, { payload }: PayloadAction<string>) => {
      state.list = state.list.filter(contact => contact.id !== payload);
    },
    favouriteSet: (state, { payload }: PayloadAction<{ id: string; favourite: boolean }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.favourite = payload.favourite;
      }
    },
    blockedSet: (state, { payload }: PayloadAction<{ id: string; blocked: boolean }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.blocked = payload.blocked;
      }
    },
    // We deleted the chat for everyone: `request` goes to them until they confirm it (a newer one replaces it).
    chatClearAsked: (state, { payload }: PayloadAction<{ id: string; request: string }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.clearChat = payload.request;
      }
    },
    // They confirmed `request` (an older one's late confirmation changes nothing).
    chatClearConfirmed: (state, { payload }: PayloadAction<{ id: string; request: string }>) => {
      const contact = find(state, payload.id);

      if (contact?.clearChat === payload.request) {
        delete contact.clearChat;
      }
    },
    // They deleted the chat for everyone, and it was done here.
    chatClearDone: (state, { payload }: PayloadAction<{ id: string; request: string }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.clearedBy = payload.request;
      }
    },
    // They told us whether we may delete their messages from their device too.
    letDeleteHeard: (state, { payload }: PayloadAction<{ id: string; on: boolean }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        if (payload.on) {
          contact.letsDelete = true;
        } else {
          delete contact.letsDelete;
        }
      }
    },
    archivedSet: (state, { payload }: PayloadAction<{ id: string; archived: boolean }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.archived = payload.archived;
      }
    },
    // Snoozed until `until`, or not any more (null).
    snoozedSet: (state, { payload }: PayloadAction<{ id: string; until: number | null }>) => {
      const contact = find(state, payload.id);

      if (!contact) {
        return;
      }

      if (payload.until === null) {
        delete contact.snoozedUntil;
      } else {
        contact.snoozedUntil = payload.until;
      }
    },
    verifiedSet: (state, { payload }: PayloadAction<{ id: string; verified: boolean }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.verified = payload.verified;
      }
    },
    // They sent their picture, or told us they have none.
    pictureReceived: (state, { payload }: PayloadAction<{ id: string; picture: string | null }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        if (payload.picture) {
          contact.picture = payload.picture;
        } else {
          delete contact.picture;
        }
      }
    },
    // They sent their name, mood, phone number, description and birthday; empty ones are removed.
    infoReceived: (state, { payload }: PayloadAction<{ id: string; info: ProfileInfo }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        for (const field of ['firstName', 'lastName', 'mood', 'phone', 'about', 'birthday'] as const) {
          if (payload.info[field]) {
            contact[field] = payload.info[field];
          } else {
            delete contact[field];
          }
        }
      }
    },
    // Exactly these contacts are the exceptions to one choice for everyone about a permission (see isExcepted).
    exceptionsChosen: (
      state,
      { payload: { permission, everyone, ids } }: PayloadAction<{
        permission: Permission;
        everyone: boolean;
        ids: string[];
      }>,
    ) => {
      const field = everyone ? 'denied' : 'allowed';

      for (const contact of state.list) {
        const others = (contact[field] ?? []).filter(other => other !== permission);
        const now = ids.includes(contact.id) ? [...others, permission].sort((a, b) => a - b) : others;

        if (now.length) {
          contact[field] = now;
        } else {
          delete contact[field];
        }
      }
    },
    // We are connected to them, or just were, at `at`.
    contactSeen: (state, { payload }: PayloadAction<{ id: string; at: number }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.lastConnected = payload.at;
      }
    },
    // Rotation, proposer side: start listening on the new secret, keep sending on the old one until confirmed.
    secretProposed: (state, { payload }: PayloadAction<{ id: string; secret: string }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.secrets = [payload.secret, ...contact.secrets.filter(s => s !== payload.secret)].slice(0, MAX_SECRETS);
      }
    },
    // Rotation, other side: use the new secret right away, but keep listening on the old ones for now.
    secretAdopted: (state, { payload }: PayloadAction<{ id: string; secret: string }>) => {
      const contact = find(state, payload.id);

      if (contact) {
        contact.secrets = [payload.secret, ...contact.secrets.filter(s => s !== payload.secret)].slice(0, MAX_SECRETS);
        contact.sendSecret = payload.secret;
      }
    },
    // Both sides confirmed the new secret: retire the old ones.
    secretConfirmed: (state, { payload }: PayloadAction<{ id: string; secret: string }>) => {
      const contact = find(state, payload.id);

      if (contact?.secrets.includes(payload.secret)) {
        contact.secrets = [payload.secret];
        contact.sendSecret = payload.secret;
      }
    },
  },
});

export const {
  contactsLoaded,
  contactAdded,
  contactReplaced,
  contactRenamed,
  contactDeleted,
  favouriteSet,
  blockedSet,
  chatClearAsked,
  chatClearConfirmed,
  chatClearDone,
  letDeleteHeard,
  archivedSet,
  snoozedSet,
  verifiedSet,
  pictureReceived,
  infoReceived,
  exceptionsChosen,
  contactSeen,
  secretProposed,
  secretAdopted,
  secretConfirmed,
} = contactsSlice.actions;

export const contactsReducer = contactsSlice.reducer;
