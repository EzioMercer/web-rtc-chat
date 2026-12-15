import { useEffect, useRef } from 'react';
import { chatPickEnded, pickEnded } from '../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

// Selecting messages (see PickBar) or chats (see ChatPickBar) adds a history entry, so the phone's back gesture (or
// browser back) ends the selection and the chat or list stays. Its going back, either way, is heard first (a capturing
// listener on the window runs before the others) and kept from the chat's and the archive's hooks (see useBackToList,
// useBackFromArchive): to them nothing changed. Only one selection is on at a time, so one entry serves both.
export const useBackFromPick = () => {
  const dispatch = useAppDispatch();
  const picking = useAppSelector(state => state.ui.picking !== null || state.ui.chatPicking !== null);
  const pushed = useRef(false);
  // Our own going back, after the selection ended another way.
  const leaving = useRef(false);

  useEffect(() => {
    if (picking && !pushed.current) {
      window.history.pushState({ ...window.history.state as object, pick: true }, '');
      pushed.current = true;
    } else if (!picking && pushed.current) {
      pushed.current = false;

      if (window.history.state?.pick) {
        leaving.current = true;
        window.history.back();
      }
    }
  }, [picking]);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      if (leaving.current) {
        leaving.current = false;
        e.stopImmediatePropagation();
      } else if (pushed.current && !window.history.state?.pick) {
        pushed.current = false;
        e.stopImmediatePropagation();
        dispatch(pickEnded());
        dispatch(chatPickEnded());
      }
    };

    window.addEventListener('popstate', onPop, { capture: true });

    return () => window.removeEventListener('popstate', onPop, { capture: true });
  }, [dispatch]);
};
