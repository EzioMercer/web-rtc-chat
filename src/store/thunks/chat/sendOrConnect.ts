import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import type { KeptSignal } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { sendSignals } from './sendSignals.ts';

// Sends what a change just made in chat `key` left to send, now if the connection is open. If it isn't, it opens one
// for it: it goes as that opens (see sendPending). (The manual connection can't come back.)
export const sendOrConnect = (key: string, signals: KeptSignal[]): AppThunk => (dispatch) => {
  if (!dispatch(sendSignals(key, signals)) && key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }
};
