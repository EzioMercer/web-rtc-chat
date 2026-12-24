import { useEffect } from 'react';
import { theirVideo } from '../../store/call/theirVideo.ts';
import { openFloating } from '../../store/thunks/call/openFloating.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';

// Not in TypeScript's own list yet.
const ACTION = 'enterpictureinpicture' as MediaSessionAction;

// While their video is on, the browser may open the floating window by itself as we go to another tab, and close it as
// we come back: Chrome and Edge do, in a call, unless it is turned off for this site there. Others don't know the
// action, and have only the button (FloatButton).
export const useAutoFloat = () => {
  const dispatch = useAppDispatch();
  const video = useAppSelector(state => theirVideo(state.call));

  useEffect(() => {
    if (!video) {
      return undefined;
    }

    const listen = (open: (() => void) | null) => {
      try {
        navigator.mediaSession.setActionHandler(ACTION, open);
      } catch {
        // Not known here.
        return;
      }
    };

    listen(() => void dispatch(openFloating(true)));

    return () => listen(null);
  }, [dispatch, video]);
};
