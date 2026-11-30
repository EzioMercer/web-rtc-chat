import { useEffect, useRef } from 'react';
import { archiveShown } from '../../store/ui/uiSlice.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

// Opening the archived contacts adds a history entry, so the phone's back gesture (or browser back) returns to the
// other contacts. A chat opened from there has its own entry above this one (see useBackToList).
export const useBackFromArchive = () => {
  const dispatch = useAppDispatch();
  const open = useAppSelector(state => state.ui.archiveOpen);
  const pushed = useRef(false);

  useEffect(() => {
    if (open && !pushed.current) {
      window.history.pushState({ archive: true }, '');
      pushed.current = true;
    } else if (!open && pushed.current) {
      pushed.current = false;

      if (window.history.state?.archive) {
        window.history.back();
      }
    }
  }, [open]);

  useEffect(() => {
    const onPop = () => {
      // Only when this entry itself was left, not a chat's above it.
      if (pushed.current && !window.history.state?.archive) {
        pushed.current = false;
        dispatch(archiveShown(false));
      }
    };

    window.addEventListener('popstate', onPop);

    return () => window.removeEventListener('popstate', onPop);
  }, [dispatch]);
};
