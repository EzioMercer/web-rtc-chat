import { useEffect } from 'react';
import { tellWatching } from '../../store/thunks/call/tellWatching.ts';
import { useAppDispatch } from '../../store/useAppDispatch.ts';
import { useAppSelector } from '../../store/useAppSelector.ts';
import { useAway } from './useAway.ts';

// During a call, their video stops while nobody looks at the app (see tellWatching): also one turned on meanwhile, or a
// call that starts then.
export const usePausedVideo = () => {
  const dispatch = useAppDispatch();
  const away = useAway();
  const status = useAppSelector(state => state.call.status);
  const video = useAppSelector(state => state.call.remoteCam || state.call.remoteScreen);
  const pause = useAppSelector(state => state.settings.pauseUnseenVideo);

  useEffect(() => {
    dispatch(tellWatching(away));
  }, [dispatch, away, status, video, pause]);
};
