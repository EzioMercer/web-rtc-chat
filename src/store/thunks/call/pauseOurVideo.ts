import { sessions } from '../../../core/webrtc/state.ts';
import { tuneSenders } from '../../../core/webrtc/tuneSenders.ts';
import type { AppThunk } from '../../store.ts';

// They stopped looking at our video (`paused`) or look again: it stops going out, or goes out again at once, also what
// we turn on meanwhile (see tuneSenders). The camera stays on, and nothing here shows it.
export const pauseOurVideo = (key: string, paused: boolean): AppThunk => () => {
  const session = sessions.get(key);

  if (session) {
    session.unwatched = paused;
    void tuneSenders(session);
  }
};
