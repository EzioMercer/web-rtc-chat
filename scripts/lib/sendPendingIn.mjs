import { dispatch } from './dispatch.mjs';

// Everything still waiting goes over the manual connection again, as when it opens.
export const sendPendingIn = page => dispatch(page, 'store/thunks/chat/sendPending.ts', 'sendPending', 'manual');
