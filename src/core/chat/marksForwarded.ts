import { type Message, MessageAuthor } from './types.ts';

// Whether a forward of this message gets the "Forwarded" mark when asked for: theirs, or already forwarded once. Our
// own words never do: passed on, they are still ours.
export const marksForwarded = (message: Message): boolean => message.from === MessageAuthor.Peer
  || ('forwarded' in message && message.forwarded === true);
