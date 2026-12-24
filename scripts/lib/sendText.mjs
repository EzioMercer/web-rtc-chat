import { dispatch } from './dispatch.mjs';

// A text sent as if written in the box; without `key`, over the manual connection.
export const sendText = (page, text, key = 'manual') => (
  dispatch(page, 'store/thunks/chat/sendMessage.ts', 'sendMessage', key, text)
);
