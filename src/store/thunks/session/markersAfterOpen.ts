import { MessageAuthor, MessageKind } from '../../../core/chat/types.ts';
import { awaitedFiles } from '../../../core/webrtc/awaitedFiles.ts';
import { MARKER_KEEP_MS } from '../../../core/webrtc/config.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import type { Session } from '../../../core/webrtc/types.ts';
import { markersPassed } from '../../chat/chatSlice.ts';
import { waitingMessages } from '../../chat/waitingMessages.ts';
import type { AppThunk } from '../../store.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';

// The connection opened: they send again, as it opens, every message of theirs we didn't confirm. Once it has been
// open MARKER_KEEP_MS, those copies have come, so the markers of their messages we deleted before it opened go (see
// DeletedMessage). One deleted meanwhile waits for the next connection: its confirmation may have been lost. So does
// a file whose copy was offered but whose channel hasn't come yet (see receiveFileOffer).
export const markersAfterOpen = (session: Session): AppThunk => (dispatch, getState) => {
  const ids = waitingMessages(chatOf(getState().chat, session.key))
    .filter(message => message.kind === MessageKind.Deleted && message.from === MessageAuthor.Peer)
    .map(message => message.id);

  if (!ids.length) {
    return;
  }

  window.setTimeout(() => {
    if (sessions.get(session.key) === session && session.channel?.readyState === 'open') {
      const awaited = awaitedFiles.get(session.key);

      dispatch(markersPassed({ key: session.key, ids: ids.filter(id => !awaited?.has(id)) }));
    }
  }, MARKER_KEEP_MS);
};
