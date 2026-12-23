import { NOTES_KEY } from '../../../core/chat/config.ts';
import { chatForgotten } from '../../ui/uiSlice.ts';
import type { AppThunk } from '../../store.ts';
import { clearConversation } from './clearConversation.ts';

// Deletes everything in Notes, with what was being written there. It stays open, empty.
export const clearNotes = (): AppThunk => (dispatch) => {
  dispatch(chatForgotten(NOTES_KEY));
  dispatch(clearConversation(NOTES_KEY));
};
