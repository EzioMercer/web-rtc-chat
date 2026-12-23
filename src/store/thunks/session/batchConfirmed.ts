import { ControlType, type Session } from '../../../core/webrtc/types.ts';
import { changesDelivered } from '../../chat/chatSlice.ts';
import type { AppThunk } from '../../store.ts';
import { chatDeleteConfirmed } from '../chat/chatDeleteConfirmed.ts';

// They made and saved every change of our batch `n` of this connection (see BatchSignal): none of them goes again.
export const batchConfirmed = (session: Session, n: number): AppThunk => (dispatch) => {
  const signals = session.unconfirmed.get(n);

  if (!signals) {
    return;
  }

  session.unconfirmed.delete(n);
  dispatch(changesDelivered({ key: session.key, signals }));

  signals.forEach((signal) => {
    if (signal.t === ControlType.ChatDelete) {
      dispatch(chatDeleteConfirmed(session.key, signal.id));
    }
  });
};
