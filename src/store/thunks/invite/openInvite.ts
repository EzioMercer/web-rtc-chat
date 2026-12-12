import { activeInvites } from '../../../core/signaling/activeInvites.ts';
import { parseInviteLink } from '../../../core/signaling/parseInviteLink.ts';
import { inviteError, inviteReceived } from '../../invites/invitesSlice.ts';
import type { AppThunk } from '../../store.ts';
import { now } from '../../../core/time/now.ts';

// Someone gave us an invite (link, QR or pasted code). Returns whether it is usable.
export const openInvite = (text: string): AppThunk<boolean> => (dispatch) => {
  const payload = parseInviteLink(text);

  if (!payload) {
    dispatch(inviteError({ key: 'invite.notLink' }));

    return false;
  }

  if ([...activeInvites.values()].some(invite => invite.commitment === payload.c)) {
    dispatch(inviteError({ key: 'invite.own' }));

    return false;
  }

  if (payload.e * 1000 < now()) {
    dispatch(inviteError({ key: 'invite.expired' }));

    return false;
  }

  dispatch(inviteReceived({ commitment: payload.c, secret: payload.s, expiresAt: payload.e * 1000 }));

  return true;
};
