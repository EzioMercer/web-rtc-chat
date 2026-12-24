import { deriveMailbox } from '../../../core/nostr/deriveMailbox.ts';
import { listen } from '../../../core/nostr/listen.ts';
import { stopListening } from '../../../core/nostr/stopListening.ts';
import { utcDay } from '../../../core/nostr/utcDay.ts';
import { activeInvites } from '../../../core/signaling/activeInvites.ts';
import { pendingJoins } from '../../../core/signaling/pendingJoins.ts';
import { RouteKind, routes, type Route } from '../../../core/signaling/routes.ts';
import type { AppThunk } from '../../store.ts';
import { handleSignal } from './handleSignal.ts';
import { isCutOff } from '../../contacts/isCutOff.ts';
import { mailboxDay } from './mailboxDay.ts';
import { AppPhase } from '../../app/types.ts';
import { now } from '../../../core/time/now.ts';

let version = 0;

// Listens on every mailbox where someone may reach us: each contact's (yesterday, today and tomorrow, to cover
// clock differences around midnight, for every secret still in use) but those we blocked (unless our Delete chat for
// everyone still waits for them: their answers come there), our open invite's, and
// those of invites we used and wait on.
export const refreshMailboxes = (): AppThunk<Promise<void>> => async (dispatch, getState) => {
  if (getState().app.phase !== AppPhase.Ready) {
    return;
  }

  // Offline on purpose (a backup): nothing may come in.
  if (getState().app.paused) {
    version += 1;
    stopListening();

    return;
  }

  const mine = ++version;
  const keys = new Map<string, Uint8Array>();
  const next = new Map<string, Route>();
  const days = [utcDay(-1), utcDay(), utcDay(1)];

  mailboxDay.day = days[1];

  for (const contact of getState().contacts.list.filter(c => !isCutOff(getState().contacts, c.id))) {
    for (const secret of contact.secrets) {
      for (const day of days) {
        const mailbox = await deriveMailbox(secret, contact.myKey, day);

        keys.set(mailbox.pk, mailbox.sk);
        next.set(mailbox.pk, { kind: RouteKind.Contact, id: contact.id });
      }
    }
  }

  activeInvites.forEach(({ sk, expiresAt }, pk) => {
    if (expiresAt > now()) {
      keys.set(pk, sk);
      next.set(pk, { kind: RouteKind.Invite });
    }
  });

  pendingJoins.forEach(({ sk }, pk) => {
    keys.set(pk, sk);
    next.set(pk, { kind: RouteKind.Reveal });
  });

  // A newer refresh started while this one was deriving keys.
  if (mine !== version) {
    return;
  }

  routes.clear();
  next.forEach((route, pk) => routes.set(pk, route));
  listen(keys, (mailbox, plaintext) => void dispatch(handleSignal(mailbox, plaintext)));
};
