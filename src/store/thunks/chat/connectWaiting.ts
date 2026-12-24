import { chatOf } from '../../../core/chat/chatOf.ts';
import type { Contact } from '../../../core/contacts/types.ts';
import { now } from '../../../core/time/now.ts';
import { RETRY_SPREAD_MS } from '../../../core/webrtc/config.ts';
import { retryPause } from '../../../core/webrtc/retryPause.ts';
import { AppPhase } from '../../app/types.ts';
import { hasToSend } from '../../chat/hasToSend.ts';
import { isCutOff } from '../../contacts/isCutOff.ts';
import { SessionStatus } from '../../sessions/types.ts';
import type { AppThunk } from '../../store.ts';
import { connectContact } from '../contact/connectContact.ts';
import { tries } from '../contact/tries.ts';

// Contacts whose try is about to start.
const queued = new Set<string>();

// Connects to every contact we want to reach and aren't connected to: whoever we have something waiting for (see
// hasToSend, or a chat deleted for everyone), so it goes even if their chat isn't open, and the open chat's. Each is
// tried again after a pause that grows (see retryPause), `atMost` this long (ms; 0: everyone now, as after unlocking
// and when the device is back online). Looked at every RETRY_CHECK_MS (see afterUnlock). They start one after another,
// those we were connected to last first.
export const connectWaiting = (atMost = Infinity): AppThunk => (dispatch, getState) => {
  const { app, contacts, chat, sessions, ui } = getState();

  // Offline on purpose or without a network: nobody is tried until then (see connectContact).
  if (app.phase !== AppPhase.Ready || app.paused || !app.online) {
    return;
  }

  const wanted = ({ id, clearChat }: Contact) => id === ui.selected || clearChat !== undefined
    || hasToSend(chatOf(chat, id));

  const due = ({ id, lastConnected }: Contact) => {
    const last = tries.get(id);
    const away = lastConnected === null ? 0 : now() - lastConnected;

    return !last || performance.now() - last.at >= Math.min(retryPause(last, away, id === ui.selected), atMost);
  };

  contacts.list
    .filter(contact => sessions.status[contact.id] !== SessionStatus.Connected && !queued.has(contact.id)
      && !isCutOff(contacts, contact.id) && due(contact) && wanted(contact))
    .sort((a, b) => (b.lastConnected ?? 0) - (a.lastConnected ?? 0))
    .forEach(({ id }, index) => {
      if (index === 0) {
        void dispatch(connectContact(id));

        return;
      }

      queued.add(id);
      window.setTimeout(() => {
        queued.delete(id);
        void dispatch(connectContact(id));
      }, index * RETRY_SPREAD_MS);
    });
};
