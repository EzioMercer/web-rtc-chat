import { newSecret } from '../../../core/signaling/newSecret.ts';
import { secretProposed } from '../../contacts/contactsSlice.ts';
import type { AppThunk } from '../../store.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { sendRotate } from './sendRotate.ts';

// Each time the direct connection opens, one side (always the same one) proposes a new mailbox secret.
// It travels over the encrypted direct connection, so relays never see it, and a copied invite or an old
// secret stops working. One they haven't confirmed yet (the connection broke first) is proposed again, not a newer one:
// they may use it already, or still the old one, and we listen on both until we know. New ones each time would push
// those off the list (see MAX_SECRETS), and we would never hear them again.
export const startRotation = (id: string): AppThunk => (dispatch, getState) => {
  const contact = getState().contacts.list.find(c => c.id === id);

  if (!contact || contact.myKey > contact.identity) {
    return;
  }

  const [newest] = contact.secrets;
  const secret = newest !== undefined && newest !== contact.sendSecret ? newest : newSecret();

  dispatch(secretProposed({ id, secret }));
  void dispatch(sendRotate(id, { t: ControlType.Rotate, secret }));
};
