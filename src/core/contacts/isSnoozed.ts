import type { Contact } from './types.ts';

// Whether a contact's chat is snoozed at `time` (ms since 1970): it ends by itself, with nothing to change then.
export const isSnoozed = ({ snoozedUntil = 0 }: Contact, time: number) => snoozedUntil > time;
