import { pinReach } from './pinReach.ts';
import { type Message, PinReach } from './types.ts';

// Whether a message can get our reaction: only what the other side surely has, as for pinning for everyone (theirs,
// ours they confirmed, a file of ours once it all arrived; see pinReach), so it never comes before the message. Not
// the app's own notes or markers. What we can't send to (a blocked contact) is checked where it is offered.
export const canReact = (message: Message): boolean => pinReach(message) === PinReach.Everyone;
