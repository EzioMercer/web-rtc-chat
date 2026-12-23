import { type BatchSignal, ControlType, type Session } from '../../../core/webrtc/types.ts';
import type { AppThunk } from '../../store.ts';
import { saveChatNow } from '../chat/saveChatNow.ts';
import { receiveChange } from './receiveChange.ts';

// Makes their changes (see BatchSignal), in order, saves the chat once and only then confirms them all: a confirmed one
// is never sent again, so it must be on this device for good, also if the app is closed right after. If one couldn't
// be made or saved (the device is full), none is confirmed: they send them again when the next connection opens. The
// answer goes over the connection the batch came on, which numbered it; if that one is gone, they send it again too.
export const receiveBatch = (session: Session, { n, items }: BatchSignal): AppThunk<Promise<void>> => async (
  dispatch,
) => {
  let made = true;

  for (const signal of items) {
    try {
      await dispatch(receiveChange(session.key, signal));
    } catch (err) {
      console.error('Their change not made', err);
      made = false;
    }
  }

  if (await dispatch(saveChatNow(session.key)) && made && session.channel?.readyState === 'open') {
    session.channel.send(JSON.stringify({ t: ControlType.Ack, n }));
  }
};
