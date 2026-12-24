import { sendKept } from '../../../core/webrtc/sendKept.ts';
import { ControlType, type KeptSignal } from '../../../core/webrtc/types.ts';
import { sessions } from '../../../core/webrtc/state.ts';
import { messagesSent } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { uploadFile } from './uploadFile.ts';

// Sends changes of chat `key` that wait where they were made (see waitingSignals) over its connection, a file's bytes
// after its offer. Returns whether they went: without a connection they go as one opens (see sendPending).
export const sendSignals = (key: string, signals: KeptSignal[]): AppThunk<boolean> => (dispatch) => {
  if (!signals.length) {
    return true;
  }

  if (sessions.get(key)?.channel?.readyState !== 'open') {
    return false;
  }

  signals.forEach((signal) => {
    if (signal.t === ControlType.FileOffer) {
      void dispatch(uploadFile(key, signal.id));
    } else {
      sendKept(key, signal);
    }
  });

  // Shown as on their way.
  const ids = signals.flatMap(signal => (
    signal.t === ControlType.Text || signal.t === ControlType.Location ? [signal.id] : []));

  if (ids.length) {
    dispatch(messagesSent({ key, ids }));
  }

  return true;
};
