import { useBackToClose } from '../../hooks/useBackToClose.ts';
import { selectConversation } from '../../store/thunks/chat/selectConversation.ts';
import { archiveShown, chatPickEnded, findEnded, pickEnded, searchChanged } from '../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

// What going back (a phone's gesture, the browser's button) closes, the last one opened first: the open chat, the
// archived contacts, the search in all chats and in this one, and selected messages or chats.
export const useBackLayers = () => {
  const dispatch = useAppDispatch();
  const chat = useAppSelector(state => state.ui.selected !== null);
  const archive = useAppSelector(state => state.ui.archiveOpen);
  const search = useAppSelector(state => state.ui.search !== '');
  const find = useAppSelector(state => state.ui.finding !== null);
  const picking = useAppSelector(state => state.ui.picking !== null || state.ui.chatPicking !== null);

  useBackToClose(chat, () => dispatch(selectConversation(null)));
  useBackToClose(archive, () => dispatch(archiveShown(false)));
  useBackToClose(search, () => dispatch(searchChanged('')));
  useBackToClose(find, () => dispatch(findEnded()));
  useBackToClose(picking, () => {
    dispatch(pickEnded());
    dispatch(chatPickEnded());
  });
};
