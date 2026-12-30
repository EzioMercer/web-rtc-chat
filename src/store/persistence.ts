import { chatOf } from '../core/chat/chatOf.ts';
import { createListenerMiddleware, isAnyOf, type PayloadAction } from '@reduxjs/toolkit';
import { messageById } from '../core/chat/messageById.ts';
import { deleteChat } from '../core/history/deleteChat.ts';
import { historySaver } from '../core/history/historySaver.ts';
import { memoryFileKey } from '../core/history/memoryFileKey.ts';
import { memoryFiles } from '../core/history/memoryFiles.ts';
import { saveFileBytes } from '../core/history/saveFileBytes.ts';
import { saveContacts } from '../core/identity/saveContacts.ts';
import { saveProfile } from '../core/identity/saveProfile.ts';
import { saveSettings } from '../core/identity/saveSettings.ts';
import {
  chatsRead,
  conversationCleared,
  conversationEmptied,
  fileAdded,
  fileCompleted,
  fileMade,
  fileRestarted,
  locationAdded,
  messageDeleted,
  messageEdited,
  messagePinned,
  messageQueued,
  messageReacted,
  messageUnpinned,
  messagesSeen,
  messagesSent,
  tellingDropped,
} from './chat/chatSlice.ts';
import { type ChatState, MessageAuthor, MessageKind } from '../core/chat/types.ts';
import {
  archivedSet,
  blockedSet,
  chatClearAsked,
  chatClearConfirmed,
  chatClearDone,
  contactAdded,
  contactDeleted,
  contactRenamed,
  contactReplaced,
  contactSeen,
  exceptionsChosen,
  favouriteSet,
  infoReceived,
  letDeleteHeard,
  pictureReceived,
  secretAdopted,
  secretConfirmed,
  secretProposed,
  snoozedSet,
  verifiedSet,
} from './contacts/contactsSlice.ts';
import { isSavedChat } from './contacts/isSavedChat.ts';
import type { Contact } from '../core/contacts/types.ts';
import { infoChosen, pictureChosen, profileRestored, hiddenChosen } from './profile/profileSlice.ts';
import type { ProfileState } from '../core/profile/types.ts';
import {
  echoGuardChosen,
  formatsChosen,
  letDeleteChosen,
  mapChosen,
  notificationsChosen,
  pauseUnseenVideoChosen,
  sendSmallerChosen,
  settingsLoaded,
  skipKnownFilesChosen,
  speechChosen,
  tellSeenChosen,
} from './settings/settingsSlice.ts';
import { MapChoice, type SettingsState } from '../core/settings/types.ts';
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
    chatClearAsked,
    chatClearConfirmed,
    chatClearDone,
    contactAdded,
    contactDeleted,
    contactRenamed,
    contactReplaced,
    contactSeen,
    exceptionsChosen,
    favouriteSet,
    infoReceived,
    letDeleteHeard,
    pictureReceived,
    secretAdopted,
    secretConfirmed,
    secretProposed,
    snoozedSet,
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
  matcher: isAnyOf(
    echoGuardChosen,
    formatsChosen,
    letDeleteChosen,
    mapChosen,
    notificationsChosen,
    pauseUnseenVideoChosen,
    sendSmallerChosen,
    skipKnownFilesChosen,
    speechChosen,
    tellSeenChosen,
  ),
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
  matcher: isAnyOf(infoChosen, pictureChosen, profileRestored, hiddenChosen),
  effect: async (_action, api) => {
    await saveProfile((api.getState() as { profile: ProfileState }).profile);
  },
});

// The chats that changed between these two states (the store never changes one in place, so a changed one is a new
// object).
const changedChats = (before: ChatState, now: ChatState): string[] => [
  ...new Set([...Object.keys(before), ...Object.keys(now)]),
].filter(key => before[key] !== now[key]);

// What we write or change in a chat ourselves, and tell the other side: it must not be lost here once they have it.
// Also that it left (messagesSent, fileRestarted): an edit of one that never did isn't told (see editMessage).
const isOurs = isAnyOf(
  chatsRead,
  fileAdded,
  fileMade,
  fileRestarted,
  locationAdded,
  messageDeleted,
  messageEdited,
  messagePinned,
  messageQueued,
  messageReacted,
  messageUnpinned,
  messagesSeen,
  messagesSent,
  // What was still to be told as seen is dropped: it must not go once telling is on again.
  tellingDropped,
);

// Saves a chat a moment after anything in it changes, whatever the action (not the manual connection's, see
// isSavedChat), and what we did in it at once. What only this tab sees, like a file's progress, isn't written (see
// historySaver). A cleared chat is deleted instead (below).
persistence.startListening({
  predicate: (action, now, before) => (now as State).chat !== (before as State).chat
    && !conversationCleared.match(action) && !conversationEmptied.match(action),
  effect: (action, api) => {
    const before = (api.getOriginalState() as State).chat;
    const { chat, contacts } = api.getState() as State;

    changedChats(before, chat).forEach((key) => {
      if (isSavedChat(contacts, key)) {
        const read = () => chatOf((api.getState() as State).chat, key);

        if (isOurs(action)) {
          void historySaver.saveNow(key, read);
        } else {
          historySaver.schedule(key, read);
        }
      }
    });
  },
});

// A file's content is saved on the device, unless it was deleted meanwhile (or its chat isn't saved).
const saveFile = (chat: string, id: string, from: MessageAuthor, state: State) => {
  const blob = memoryFiles.get(memoryFileKey(chat, id));
  const file = messageById(chatOf(state.chat, chat).messages, id);

  if (!blob || file?.kind !== MessageKind.File || file.from !== from
    || !isSavedChat(state.contacts, chat)) {
    return Promise.resolve();
  }

  return saveFileBytes(chat, id, blob).catch((err: unknown) => console.error('File not saved', err));
};

// Ours as soon as it is chosen, so it can be sent again after a reload; one sent smaller, once its smaller copy is made
// (the chosen file isn't kept).
persistence.startListening({
  actionCreator: fileAdded,
  effect: async ({ payload }, api) => {
    await saveFile(payload.key, payload.file.id, MessageAuthor.Me, api.getState() as State);
  },
});

persistence.startListening({
  actionCreator: fileMade,
  effect: async ({ payload }, api) => {
    await saveFile(payload.key, payload.id, MessageAuthor.Me, api.getState() as State);
  },
});

// Theirs once it arrived completely.
persistence.startListening({
  actionCreator: fileCompleted,
  effect: async ({ payload }, api) => {
    await saveFile(payload.key, payload.id, MessageAuthor.Peer, api.getState() as State);
  },
});

// What it kept (see conversationEmptied) is written again after it, as new.
persistence.startListening({
  matcher: isAnyOf(conversationCleared, conversationEmptied),
  effect: async (action, api) => {
    const { payload } = action as PayloadAction<string>;

    await deleteChat(payload).catch((err: unknown) => console.error('Chat not deleted', err));

    const { chat, contacts } = api.getState() as State;

    if (chatOf(chat, payload).messages.length && isSavedChat(contacts, payload)) {
      historySaver.schedule(payload, () => chatOf((api.getState() as State).chat, payload));
    }
  },
});
