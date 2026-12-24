import { now } from '../time/now.ts';
import { KEPT_TOGETHER_MS, OLD_OFFER_S } from './config.ts';

// Fresh: whoever sent the offer waits for our answer. Old: a relay kept it for us, and the attempt it belongs to is
// over by now. Overtaken: a newer one of theirs came just before it.
export enum OfferAge {
  Fresh,
  Old,
  Overtaken,
}

// Contact id -> the newest offer of theirs that came: which attempt it is (`sid`), when they signed it (unix seconds)
// and when it came (performance.now()).
const newest = new Map<string, { sid: string; ts: number; at: number }>();

// Tells how old the offer of contact `id` that just came is. Relays that kept several hand them over all at once,
// newest first. One that is sent again belongs to an attempt still going on, however old it looks: our clocks differ.
export const offerAge = (id: string, sid: string, ts: number): OfferAge => {
  const last = newest.get(id);

  if (last && ts < last.ts && performance.now() - last.at < KEPT_TOGETHER_MS) {
    return OfferAge.Overtaken;
  }

  newest.set(id, { sid, ts, at: performance.now() });

  return last?.sid !== sid && now() / 1000 - ts > OLD_OFFER_S ? OfferAge.Old : OfferAge.Fresh;
};
