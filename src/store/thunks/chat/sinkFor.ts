import { ContentSink } from '../../../core/history/ContentSink.ts';
import { historyState } from '../../../core/history/historyState.ts';
import { isSaving } from '../../../core/history/isSaving.ts';
import { isSavedChat } from '../../contacts/isSavedChat.ts';
import type { AppThunk } from '../../store.ts';

// Where a new file of chat `key` goes as its bytes come: a contact's or a note's is saved piece by piece; one of a
// temporary identity or the manual connection stays in memory.
export const sinkFor = (key: string): AppThunk<ContentSink> => (_, getState) => (
  isSaving() && historyState.loaded && isSavedChat(getState().contacts, key) ? ContentSink.Store : ContentSink.Memory
);
