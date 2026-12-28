import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { contactDeleted } from '../contacts/contactsSlice.ts';
import type { ChatGoal, Picking, Replying, UiState } from './types.ts';

// Editing ends: the box gets back what was written before it started.
const endEdit = (state: UiState, key: string) => {
  const editing = state.editing[key];

  if (!editing) {
    return;
  }

  if (editing.before) {
    state.drafts[key] = editing.before;
  } else {
    delete state.drafts[key];
  }

  delete state.editing[key];
};

const initialState: UiState = {
  selected: null,
  search: '',
  finding: null,
  goal: null,
  archiveOpen: false,
  replying: {},
  drafts: {},
  editing: {},
  unreadLine: null,
  picking: null,
  chatPicking: null,
  contactPage: null,
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    conversationSelected: (state, { payload }: PayloadAction<string | null>) => {
      state.selected = payload;
      state.finding = null;
      state.goal = null;
    },
    searchChanged: (state, { payload }: PayloadAction<string>) => {
      state.search = payload;
    },
    findStarted: (state, { payload }: PayloadAction<string>) => {
      state.finding = payload;
    },
    findEnded: (state) => {
      state.finding = null;
      state.goal = null;
    },
    goalSet: (state, { payload }: PayloadAction<ChatGoal | null>) => {
      state.goal = payload;
    },
    archiveShown: (state, { payload }: PayloadAction<boolean>) => {
      state.archiveOpen = payload;
    },
    // A reply started ends an edit (see Editing).
    replyStarted: (state, { payload: { key, ...replying } }: PayloadAction<Replying & { key: string }>) => {
      endEdit(state, key);
      state.replying[key] = replying;
    },
    replyEnded: (state, { payload }: PayloadAction<string>) => {
      delete state.replying[payload];
    },
    draftChanged: (state, { payload: { key, text } }: PayloadAction<{ key: string; text: string }>) => {
      if (text) {
        state.drafts[key] = text;
      } else {
        delete state.drafts[key];
      }
    },
    // One of our messages into the box, to edit (`text`: its words): what was written there is kept until it ends,
    // and a reply being written is gone (see Editing).
    editStarted: (state, { payload: { key, id, text } }: PayloadAction<{ key: string; id: string; text: string }>) => {
      const before = state.editing[key]?.before ?? state.drafts[key] ?? '';

      delete state.replying[key];
      state.editing[key] = { id, before };
      state.drafts[key] = text;
    },
    editEnded: (state, { payload }: PayloadAction<string>) => {
      endEdit(state, payload);
    },
    // A chat deleted, or its contact: what was being written in it goes with it.
    chatForgotten: (state, { payload }: PayloadAction<string>) => {
      delete state.replying[payload];
      delete state.drafts[payload];
      delete state.editing[payload];
    },
    unreadLineSet: (state, { payload }: PayloadAction<UiState['unreadLine']>) => {
      state.unreadLine = payload;
    },
    pickStarted: (state, { payload }: PayloadAction<Picking>) => {
      state.picking = payload;
      state.chatPicking = null;
    },
    // Ticks or unticks one message; unticking the last one ends the selection.
    pickToggled: (state, { payload: { key, id } }: PayloadAction<{ key: string; id: string }>) => {
      if (state.picking?.key !== key) {
        state.picking = { key, ids: [id] };
        state.chatPicking = null;

        return;
      }

      const ids = state.picking.ids.includes(id)
        ? state.picking.ids.filter(other => other !== id)
        : [...state.picking.ids, id];

      state.picking = ids.length ? { key, ids } : null;
    },
    pickEnded: (state) => {
      state.picking = null;
    },
    // Ticks or unticks one chat, starting the selection with it if none was on; unticking the last one ends it.
    chatPickToggled: (state, { payload }: PayloadAction<string>) => {
      const ids = state.chatPicking ?? [];
      const next = ids.includes(payload) ? ids.filter(id => id !== payload) : [...ids, payload];

      state.chatPicking = next.length ? next : null;
      state.picking = null;
    },
    chatPickEnded: (state) => {
      state.chatPicking = null;
    },
    contactPageOpened: (state, { payload }: PayloadAction<string>) => {
      state.contactPage = payload;
    },
    contactPageClosed: (state) => {
      state.contactPage = null;
    },
  },
  extraReducers: (builder) => {
    // From their page, or on it.
    builder.addCase(contactDeleted, (state, { payload }) => {
      if (state.contactPage === payload) {
        state.contactPage = null;
      }
    });
  },
});

export const {
  conversationSelected,
  searchChanged,
  findStarted,
  findEnded,
  goalSet,
  archiveShown,
  replyStarted,
  replyEnded,
  draftChanged,
  editStarted,
  editEnded,
  chatForgotten,
  unreadLineSet,
  pickStarted,
  pickToggled,
  pickEnded,
  chatPickToggled,
  chatPickEnded,
  contactPageOpened,
  contactPageClosed,
} = uiSlice.actions;

export const uiReducer = uiSlice.reducer;
