import { Permission } from '../../../core/privacy/types.ts';
import { sendControl } from '../../../core/webrtc/sendControl.ts';
import { ControlType } from '../../../core/webrtc/types.ts';
import { contactMay } from '../../privacy/contactMay.ts';
import type { AppThunk } from '../../store.ts';

// Tells a contact whether they may delete our messages from our device too, so their app offers it only when it works.
export const tellLetDelete = (id: string): AppThunk => (_dispatch, getState) => {
  sendControl(id, { t: ControlType.LetDelete, on: contactMay(getState(), id, Permission.DeleteOurs) });
};
