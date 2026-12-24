import { pinSignal } from '../../../core/chat/pinSignal.ts';
import { stillToSend } from '../../../core/chat/stillToSend.ts';
import type { KeptSignal } from '../../../core/webrtc/types.ts';
import { chatOf } from '../../../core/chat/chatOf.ts';
import type { AppThunk } from '../../store.ts';
import { findMessage } from './findMessage.ts';
import { sendOrConnect } from './sendOrConnect.ts';

// Tells the other side of the change of kind `t` just made to message `id` of chat `key`: every action writes its
// change in the chat first, then calls this, which sends the newest of that kind waiting there, exactly as it would go
// again until they confirm it (see waitingSignals). Nothing waits (in Notes, or an edit of a text that never left):
// nothing goes.
export const sendChange = (key: string, id: string, t: KeptSignal['t']): AppThunk => (dispatch, getState) => {
  const message = dispatch(findMessage(key, id));
  const pins = chatOf(getState().chat, key).pins.sending?.filter(change => change.id === id) ?? [];
  const waiting = [...(message ? stillToSend(message) : []), ...pins.map(pinSignal)];

  dispatch(sendOrConnect(key, waiting.filter(signal => signal.t === t).slice(-1)));
};
