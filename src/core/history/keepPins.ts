import { MessageAuthor, MessageKind, type PinChange, type Pins } from '../chat/types.ts';
import { savedStrings } from './savedStrings.ts';
import type { StoredMessage } from './types.ts';

// A change still to send, as saved.
const isChange = (value: unknown): value is PinChange => typeof value === 'object' && value !== null
  && typeof (value as PinChange).id === 'string' && typeof (value as PinChange).on === 'boolean';

// A chat's pins as saved or in a backup (see Pins), checked: each list only once each, with the messages of
// `messages` there to pin (not a marker or the app's own note), and the changes still to send. Undefined when nothing
// is left.
export const keepPins = (value: Pins | undefined, messages: readonly StoredMessage[]): Pins | undefined => {
  const there = new Set(messages
    .filter(message => message.kind !== MessageKind.Deleted && message.from !== MessageAuthor.System)
    .map(message => message.id));
  const mine = [...new Set(savedStrings(value?.mine))].filter(id => there.has(id));
  const shared = [...new Set(savedStrings(value?.shared))].filter(id => there.has(id));
  const sending = (Array.isArray(value?.sending) ? value.sending as unknown[] : [])
    .filter(isChange)
    .map(({ id, on }) => ({ id, on }));
  const pins: Pins = {
    ...(mine.length ? { mine } : {}),
    ...(shared.length ? { shared } : {}),
    ...(sending.length ? { sending } : {}),
  };

  return Object.keys(pins).length ? pins : undefined;
};
