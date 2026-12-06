import { createListenerMiddleware, isAnyOf } from '@reduxjs/toolkit';
import { chatSnapshot } from '../core/history/chatSnapshot.ts';
import { deleteChat } from '../core/history/deleteChat.ts';
import { historySaver } from '../core/history/historySaver.ts';
import { memoryFileKey } from '../core/history/memoryFileKey.ts';
import { memoryFiles } from '../core/history/memoryFiles.ts';
import { saveFileBytes } from '../core/history/saveFileBytes.ts';
import { saveUnread } from '../core/history/saveUnread.ts';
import { saveContacts } from '../core/identity/saveContacts.ts';
import { saveProfile } from '../core/identity/saveProfile.ts';
import { saveSettings } from '../core/identity/saveSettings.ts';
import {
  addNotice,
  conversationCleared,
  conversationRead,
  fileAdded,
  fileCompleted,
  fileFailed,
  locationAdded,
  locationChanged,
  messageDelivered,
  messageDeleted,
  messageMovedToEnd,
  messageQueued,
  messagesExpired,
  fileRestarted,
  fileWaiting,
  peerLocationReceived,
  peerTextReceived,
  unreadArrived,
  unreadSeen,
  markedUnread,
  chatsRead,
} from './chat/chatSlice.ts';
import { type ChatState, MessageAuthor, MessageKind } from './chat/types.ts';
import {
  archivedSet,
  blockedSet,
  contactAdded,
  contactDeleted,
  contactMoved,
  contactRenamed,
  contactReplaced,
  contactSeen,
  favouriteToggled,
  infoReceived,
  pictureReceived,
  secretAdopted,
  secretConfirmed,
  secretProposed,
  verifiedSet,
} from './contacts/contactsSlice.ts';
import type { Contact } from './contacts/types.ts';
import { infoChosen, pictureChosen } from './profile/profileSlice.ts';
import type { ProfileState } from './profile/types.ts';
import { echoGuardChosen, formatsChosen, mapChosen, settingsLoaded } from './settings/settingsSlice.ts';
import { MapChoice, type SettingsState } from './settings/types.ts';
import { keepMapFiles } from '../core/worker/keepMapFiles.ts';
import { refreshMailboxes } from './thunks/signal/refreshMailboxes.ts';

type State = { contacts: { list: Contact[] }; chat: ChatState };

// Saves the (encrypted) contact list and updates the mailboxes we listen on whenever contacts change (a new "last
// connected" time changes no mailbox).
export const persistence = createListenerMiddleware();

persistence.startListening({
  matcher: isAnyOf(
    archivedSet,
    blockedSet,
    contactAdded,
    contactDeleted,
    contactMoved,
    contactRenamed,
    contactReplaced,
    contactSeen,
    favouriteToggled,
    infoReceived,
    pictureReceived,
    secretAdopted,
    secretConfirmed,
    secretProposed,
    verifiedSet,
  ),
  effect: async (action, api) => {
    const { list } = (api.getState() as State).contacts;

    // Listening follows the list at once (a blocked contact isn't heard while the save is still being written).
    // Typed loosely here to avoid a circular type between the store and its listeners.
    if (!contactSeen.match(action)) {
      api.dispatch(refreshMailboxes() as never);
    }

    await saveContacts(list);
  },
});

// Saves this device's (encrypted) settings whenever the user changes one.
persistence.startListening({
  matcher: isAnyOf(echoGuardChosen, formatsChosen, mapChosen),
  effect: async (_action, api) => {
    await saveSettings((api.getState() as { settings: SettingsState }).settings);
  },
});

// The worker keeps the map engine's files only while the real map is on (they are big and unused otherwise).
persistence.startListening({
  matcher: isAnyOf(settingsLoaded, mapChosen),
  effect: (_action, api) => {
    keepMapFiles((api.getState() as { settings: SettingsState }).settings.map === MapChoice.Real);
  },
});

// Saves what our contacts see of us (encrypted) whenever we change it.
persistence.startListening({
  matcher: isAnyOf(infoChosen, pictureChosen),
  effect: async (_action, api) => {
    await saveProfile((api.getState() as { profile: ProfileState }).profile);
  },
});

// Saves a contact's chat a moment after it changes (not the manual connection, which isn't a contact). A file's
// progress doesn't change what is saved, so it doesn't count.
persistence.startListening({
  matcher: isAnyOf(
    addNotice,
    peerTextReceived,
    messageQueued,
    messageDelivered,
    fileAdded,
    fileCompleted,
    fileFailed,
    locationAdded,
    peerLocationReceived,
    locationChanged,
    messageDeleted,
    messageMovedToEnd,
    fileRestarted,
    fileWaiting,
  ),
  effect: (action, api) => {
    const { key } = (action as unknown as { payload: { key: string } }).payload;

    if ((api.getState() as State).contacts.list.some(contact => contact.id === key)) {
      historySaver.schedule(key, () => chatSnapshot((api.getState() as State).chat, key));
    }
  },
});

// Waiting too long or wiped markers can change any chat with a waiting list; unchanged ones aren't written (see
// historySaver).
persistence.startListening({
  actionCreator: messagesExpired,
  effect: (_action, api) => {
    (api.getState() as State).contacts.list.forEach(({ id }) => {
      historySaver.schedule(id, () => chatSnapshot((api.getState() as State).chat, id));
    });
  },
});

// A file's content is saved on the device, unless it was deleted meanwhile (or isn't a contact's).
const saveFile = (chat: string, id: string, from: MessageAuthor, state: State) => {
  const blob = memoryFiles.get(memoryFileKey(chat, id));
  const file = state.chat.conversations[chat]?.find(m => m.kind === MessageKind.File && m.id === id);

  if (!blob || file?.from !== from || !state.contacts.list.some(contact => contact.id === chat)) {
    return Promise.resolve();
  }

  return saveFileBytes(chat, id, blob).catch((err: unknown) => console.error('File not saved', err));
};

// Ours as soon as it is chosen, so it can be sent again after a reload.
persistence.startListening({
  actionCreator: fileAdded,
  effect: async ({ payload }, api) => {
    await saveFile(payload.key, payload.file.id, MessageAuthor.Me, api.getState() as State);
  },
});

// Theirs once it arrived completely.
persistence.startListening({
  actionCreator: fileCompleted,
  effect: async ({ payload }, api) => {
    await saveFile(payload.key, payload.id, MessageAuthor.Peer, api.getState() as State);
  },
});

persistence.startListening({
  matcher: isAnyOf(
    unreadArrived,
    unreadSeen,
    markedUnread,
    conversationRead,
    chatsRead,
    messageDeleted,
    conversationCleared,
  ),
  effect: async (_action, api) => {
    await saveUnread((api.getState() as State).chat.unread).catch(() => undefined);
  },
});

persistence.startListening({
  actionCreator: conversationCleared,
  effect: async ({ payload }) => {
    await deleteChat(payload).catch((err: unknown) => console.error('Chat not deleted', err));
  },
});
