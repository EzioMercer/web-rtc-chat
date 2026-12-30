import { renewRelays } from '../../../core/nostr/renewRelays.ts';
import { EXPIRE_CHECK_MS, RETRY_CHECK_MS } from '../../../core/webrtc/config.ts';
import { onlineChanged } from '../../app/appSlice.ts';
import { messagesExpired } from '../../chat/chatSlice.ts';
import { connectWaiting } from '../chat/connectWaiting.ts';
import type { AppThunk } from '../../store.ts';
import { openInvite } from '../invite/openInvite.ts';
import { refreshMailboxes } from '../signal/refreshMailboxes.ts';
import { refreshOnNewDay } from '../signal/refreshOnNewDay.ts';
import { startSpeech } from '../speech/startSpeech.ts';
import { pendingInvite } from './pendingInvite.ts';
import { settleTimes } from '../time/settleTimes.ts';
import { now } from '../../../core/time/now.ts';
import { saveLastWorld } from '../../../core/time/saveLastWorld.ts';
import { saveClock } from '../../../core/time/saveClock.ts';

// How often the mailboxes' days are looked at (see DAY_MARGIN_MS).
const DAY_CHECK_MS = 60_000;

// The expiry check and the network watch start once per page, however often we unlock (a restore unlocks again).
let started = false;

// Starts listening for contacts, ends live locations whose time is up and stops sending stops no longer needed,
// connects to contacts we have something waiting for (now, whenever the device is back online, and again every few
// minutes while they don't answer), and opens an invite the page was opened with.
export const afterUnlock = (): AppThunk => (dispatch) => {
  if (!started) {
    started = true;
    window.setInterval(() => dispatch(messagesExpired(now())), EXPIRE_CHECK_MS);
    window.setInterval(() => dispatch(refreshOnNewDay()), DAY_CHECK_MS);
    window.addEventListener('offline', () => dispatch(onlineChanged(false)));
    window.addEventListener('online', () => {
      dispatch(onlineChanged(true));
      void renewRelays();
      dispatch(connectWaiting(0));
    });
    window.setInterval(() => dispatch(connectWaiting()), RETRY_CHECK_MS);
  }

  // The world's time may have come before the unlock: what was stamped without it, on an earlier page, takes it now,
  // and it is saved for the next page load (checks before the unlock couldn't save it).
  dispatch(settleTimes());
  saveLastWorld().catch((err: unknown) => console.warn('Time not saved', err));
  saveClock();
  dispatch(onlineChanged(navigator.onLine));
  dispatch(messagesExpired(now()));
  dispatch(connectWaiting(0));

  void dispatch(refreshMailboxes());
  void dispatch(startSpeech());

  if (pendingInvite.text) {
    dispatch(openInvite(pendingInvite.text));
    pendingInvite.text = '';
  }
};
