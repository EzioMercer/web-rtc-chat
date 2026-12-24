import { DAY_MARGIN_MS } from './config.ts';
import { utcDay } from './utcDay.ts';

// The days (UTC) whose mailboxes a note coming now may be in: today's, and near midnight the neighbouring day's too, as
// the other side's clock may be up to MAX_SKEW_S off ours. Anything for another day would be refused as too old or too
// new anyway (see openEnvelope), and asking for it would show the relays which of our addresses follow each other.
export const mailboxDays = (): string[] => [...new Set([-DAY_MARGIN_MS, 0, DAY_MARGIN_MS].map(utcDay))];
