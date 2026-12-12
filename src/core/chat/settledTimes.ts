import { keptInOrder } from './keptInOrder.ts';
import type { Message } from './types.ts';

// The world's time `world` at stopwatch time `tick` on page load `page`, and the stopwatch time of the last jump of
// the device clock (see watchClock).
export type WorldClock = { world: number; tick: number; page: string; jumpTick: number };

// A run of messages this long is settled one by one, without looking for those already in order (see keptInOrder).
const MAX_RUN = 2_000;

// The world's times of a chat's loaded messages stamped while it wasn't known (see Unsure), once it is: id -> time.
// One stamped on this page, with no jump of the device clock since, gets its exact time from the stopwatch. Any other
// (stamped before a reload, or across a sleep or a change of the device clock) keeps the device clock's time, but
// boxed: never before the world's time last known when it was stamped, nor before the message above it, nor after the
// message below it or the world's time now. Within a run of them, the most that are already in order keep their
// times, and each other one takes the time of the one above it: one written with the clock a year ahead, between
// two of the same day, goes back to that day. A chat's times then only go forward again (see pushMessage). Messages
// with unloaded ones right before them (see ChatState.gaps) start a new run with nothing known above.
export const settledTimes = (list: Message[], gaps: readonly string[], clock: WorldClock): Map<string, number> => {
  const settled = new Map<string, number>();

  for (let start = 0; start < list.length;) {
    if (!list[start].unsure) {
      start += 1;
      continue;
    }

    let end = start + 1;

    while (end < list.length && list[end].unsure && !gaps.includes(list[end].id)) {
      end += 1;
    }

    const above = start > 0 && !gaps.includes(list[start].id) ? list[start - 1] : undefined;
    const below = end < list.length && !gaps.includes(list[end].id) ? list[end] : undefined;
    const floor = above ? settled.get(above.id) ?? above.at : -Infinity;
    const ceiling = Math.min(below?.at ?? Infinity, clock.world);
    const run = list.slice(start, end);
    const times = run.map((message) => {
      const { page, tick, low, at } = message.unsure ?? { page: '', tick: 0 };
      const exact = page === clock.page && tick >= clock.jumpTick;
      const time = exact ? clock.world - (clock.tick - tick) : Math.max(at ?? message.at, low ?? -Infinity);

      return Math.max(floor, Math.min(time, ceiling));
    });
    const kept = run.length > MAX_RUN ? new Set(times.keys()) : keptInOrder(times);
    let last = floor;

    run.forEach((message, i) => {
      if (kept.has(i)) {
        last = Math.max(last, times[i]);
      } else if (last === -Infinity) {
        last = times[[...kept].reduce((a, b) => Math.min(a, b))];
      }

      settled.set(message.id, last);
    });

    start = end;
  }

  return settled;
};
