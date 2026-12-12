import { utcDay } from '../../../core/nostr/utcDay.ts';
import type { AppThunk } from '../../store.ts';
import { mailboxDay } from './mailboxDay.ts';
import { refreshMailboxes } from './refreshMailboxes.ts';

// Mailbox addresses change every day (UTC): listens on the new day's once it starts, or once a time check says it
// already has (see startTime).
export const refreshOnNewDay = (): AppThunk => (dispatch) => {
  if (mailboxDay.day && utcDay() !== mailboxDay.day) {
    void dispatch(refreshMailboxes());
  }
};
