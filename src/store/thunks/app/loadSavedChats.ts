import { NOTES_KEY } from '../../../core/chat/config.ts';
import { chatSnapshots } from '../../../core/history/chatSnapshots.ts';
import { historySaver } from '../../../core/history/historySaver.ts';
import { loadHistory } from '../../../core/history/loadHistory.ts';
import { ProtectionMode } from '../../../core/identity/types.ts';
import { vault } from '../../../core/identity/vault.ts';
import { SQLITE_FULL } from '../../../core/storage/config.ts';
import { requestPersistence } from '../../../core/storage/requestPersistence.ts';
import { AppError } from '../../../core/i18n/AppError.ts';
import { addNotice, historyLoaded } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import type { TextRef } from '../../../core/i18n/types.ts';

// Chats that already said they couldn't be saved (or are kept only in memory), so a full device doesn't fill the
// chat with the same note.
const warned = new Set<string>();

// The device is full: the browser's own error, or SQLite's "database or disk is full".
const isFull = (err: unknown) => (err instanceof DOMException && err.name === 'QuotaExceededError')
  || (err as { code?: number } | null)?.code === SQLITE_FULL;

const saveFailedNotice = (err: unknown): TextRef => {
  if (err instanceof AppError) {
    return err.text;
  }

  return isFull(err)
    ? { key: 'notice.storageFull' }
    : { key: 'notice.saveFailed', values: { detail: err instanceof Error ? err.message : String(err) } };
};

// After unlocking: the saved chats back into the store, and asks the browser to keep them (not for a temporary
// identity: it saves nothing, so the browser's prompt would only confuse).
export const loadSavedChats = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  historySaver.reset();
  historySaver.setErrorHandler((chat, err) => {
    // A note of ours (kept only in memory) isn't a failure to log on every save.
    if (!(err instanceof AppError)) {
      console.error('Chat not saved', err);
    }

    if (!warned.has(chat)) {
      warned.add(chat);
      dispatch(addNotice({ key: chat, notice: saveFailedNotice(err) }));
    }
  });

  const chats = [NOTES_KEY, ...getState().contacts.list.map(contact => contact.id)];
  const history = await loadHistory(chats).catch((err: unknown) => {
    // The app opens all the same, saving nothing about the chats this time (see historyState); every chat says so.
    console.error('Saved chats could not be loaded', err);

    return null;
  });

  dispatch(historyLoaded(history ?? { conversations: {}, unread: {}, waiting: {}, gaps: {}, pins: {}, telling: {} }));
  historySaver.loaded(chatSnapshots(getState().chat));

  if (!history) {
    chats.forEach((chat) => {
      warned.add(chat);
      dispatch(addNotice({ key: chat, notice: { key: 'notice.notLoaded' } }));
    });
  }

  if (vault.mode !== ProtectionMode.Temporary) {
    void requestPersistence();
  }
};
