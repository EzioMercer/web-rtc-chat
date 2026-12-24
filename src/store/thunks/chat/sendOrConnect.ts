import { MANUAL_KEY } from '../../../core/webrtc/config.ts';
import { sendKept } from '../../../core/webrtc/sendKept.ts';
import type { KeptSignal } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';

// Sends changes just made in chat `key`, now if the connection is open. If it isn't, it opens one for them: they wait
// where they were made (see stillToSend) and go as it opens. (The manual connection can't come back.) Returns whether
// they went.
export const sendOrConnect = (key: string, signals: KeptSignal[]): AppThunk<boolean> => (dispatch) => {
  const sent = signals.map(signal => sendKept(key, signal)).every(Boolean);

  if (!sent && key !== MANUAL_KEY) {
    void dispatch(connectContact(key));
  }

  return sent;
};
