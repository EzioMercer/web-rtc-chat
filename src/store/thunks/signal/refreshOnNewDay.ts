import { mailboxDays } from '../../../core/nostr/mailboxDays.ts';
import type { AppThunk } from '../../store.ts';
import { listenedDays } from './listenedDays.ts';
import { refreshMailboxes } from './refreshMailboxes.ts';

// Mailbox addresses change every day (UTC): listens on the next day's shortly before it starts and leaves the last
// one's shortly after (see mailboxDays), or once a time check says it is another day than the device clock did (see
// startTime).
export const refreshOnNewDay = (): AppThunk => (dispatch) => {
  if (listenedDays.days.length && mailboxDays().join() !== listenedDays.days.join()) {
    void dispatch(refreshMailboxes());
  }
};
