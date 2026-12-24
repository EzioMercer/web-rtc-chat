import type { Message } from '../../../core/chat/types.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { readChat } from '../../../core/history/readChat.ts';
import { keepAwaited } from '../../../core/history/keepAwaited.ts';
import { keepFilesInMemory } from '../../../core/history/keepFilesInMemory.ts';
import { saveAllChats } from '../../../core/history/saveAllChats.ts';
import { changeProtection } from '../../../core/identity/changeProtection.ts';
import { saveTheme } from '../../../core/theme/saveTheme.ts';
import { requestPersistence } from '../../../core/storage/requestPersistence.ts';
import { type ProtectionChoice, ProtectionMode } from '../../../core/identity/types.ts';
import { busyStarted, failed, unlocked } from '../../app/appSlice.ts';
import { messagesLoaded } from '../../chat/chatSlice.ts';
import { isSavedChat } from '../../contacts/isSavedChat.ts';
import type { AppThunk } from '../../store.ts';
import { errorMessage } from './errorMessage.ts';

// Switches how the identity is protected. Returns whether it worked. Going temporary keeps the chats in this tab
// only, so every chat is read whole into memory first (only a part of it is loaded); leaving temporary saves them.
// Neither while a backup is made or restored.
export const updateProtection = (choice: ProtectionChoice): AppThunk<Promise<boolean>> => async (
  dispatch,
  getState,
) => {
  const { backup, app } = getState();

  // What is made or restored now goes on as it began: into storage, or into memory.
  if (backup.job && (choice.mode === ProtectionMode.Temporary) !== (app.mode === ProtectionMode.Temporary)) {
    dispatch(failed({ key: 'backup.busy' }));

    return false;
  }

  dispatch(busyStarted());

  try {
    await historySaver.flush();

    const { contacts, chat, settings, profile } = getState();
    const chats = Object.fromEntries(Object.entries(chat).filter(([key]) => isSavedChat(contacts, key)));

    if (choice.mode === ProtectionMode.Temporary) {
      for (const [key, loaded] of Object.entries(chats)) {
        const messages: Message[] = [];

        await readChat(key, loaded.messages, (page) => {
          messages.push(...page);
        });
        chats[key] = { ...loaded, messages, gaps: [] };
      }

      await keepFilesInMemory(chats);
    }

    const awaited = keepAwaited();
    const startsSaving = await changeProtection(choice, contacts.list, settings, profile);

    if (choice.mode === ProtectionMode.Temporary) {
      historySaver.reset();
      awaited.putBack();
      Object.entries(chats).forEach(([key, { messages, gaps }]) => dispatch(messagesLoaded({ key, messages, gaps })));
    } else if (startsSaving) {
      await saveAllChats(chats);
      saveTheme(getState().theme);
      void requestPersistence();
    }
  } catch (err) {
    dispatch(failed(errorMessage(err)));

    return false;
  }

  dispatch(unlocked(choice.mode));

  return true;
};
