import { historySaver } from '../../../core/history/historySaver.ts';
import { loadHistory } from '../../../core/history/loadHistory.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { vault } from '../../../core/identity/vault.ts';
import { requestPersistence } from '../../../core/storage/requestPersistence.ts';
import { addNotice, historyLoaded } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import type { TextRef } from '../../../core/i18n/types.ts';

// Chats that already said they couldn't be saved, so a full device doesn't fill the chat with the same note.
const warned = new Set<string>();

const saveFailedNotice = (err: unknown): TextRef => (
  err instanceof DOMException && err.name === 'QuotaExceededError'
    ? { key: 'notice.storageFull' }
    : { key: 'notice.saveFailed', values: { detail: err instanceof Error ? err.message : String(err) } }
);

// After unlocking: the saved chats back into the store, and asks the browser to keep them (not for a temporary
// identity: it saves nothing, so the browser's prompt would only confuse).
export const loadSavedChats = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  historySaver.reset();
  historySaver.setErrorHandler((chat, err) => {
    console.error('Chat not saved', err);

    if (!warned.has(chat)) {
      warned.add(chat);
      dispatch(addNotice({ key: chat, notice: saveFailedNotice(err) }));
    }
  });

  const history = await loadHistory(getState().contacts.list.map(contact => contact.id));

  dispatch(historyLoaded(history));
  historySaver.loaded(getState().chat.conversations);

  if (vault.mode !== ProtectionMode.Temporary) {
    void requestPersistence();
  }
};
