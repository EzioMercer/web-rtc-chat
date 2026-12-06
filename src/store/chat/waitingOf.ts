import type { StoredMessage } from '../../core/history/types.ts';
import { needsCare } from './needsCare.ts';

// A chat's waiting list worked out from all its messages (see ChatState): only where every message is read anyway,
// as when a backup is restored.
export const waitingOf = (messages: StoredMessage[], now: number): string[] => messages
  .filter(message => needsCare(message, now))
  .map(message => message.id);
