import { saveContacts } from '../../../core/identity/saveContacts.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import type { RotateSignal } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';

// Says a step of the mailbox secret swap with contact `id` (see startRotation), once what it means here is saved: the
// other side goes by it, so an app closed right after must still know it. If it can't be saved, nothing is said, and
// both keep the old secret until the next connection.
export const sendRotate = (id: string, signal: RotateSignal): AppThunk<Promise<void>> => async (
  _dispatch,
  getState,
) => {
  try {
    await saveContacts(getState().contacts.list);
    sendControl(id, signal);
  } catch (err) {
    console.error('The new mailbox secret was not saved', err);
  }
};
