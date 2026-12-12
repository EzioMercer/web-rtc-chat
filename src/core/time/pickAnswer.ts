import { FAR_ANSWER_MS, SLOW_ANSWER_MS } from './config.ts';
import type { TimeAnswer } from './types.ts';

// What the answers say the world's time is, as the difference between it and the stopwatch (world - tick), or null
// when none came. Answers far from the others' middle are left out (a stale copy or a broken service among right
// ones); of two that disagree, neither middle can be told, so the faster one wins. Of those left, the one with the
// shortest round trip is the most exact; a slow one is used only when nothing faster came.
export const pickAnswer = (answers: TimeAnswer[]): number | null => {
  const valid = answers.filter(answer => Number.isFinite(answer.world) && Number.isFinite(answer.tick)
    && Number.isFinite(answer.trip) && answer.trip >= 0);

  if (!valid.length) {
    return null;
  }

  const offsets = valid.map(answer => answer.world - answer.tick).sort((a, b) => a - b);
  const middle = offsets.length % 2
    ? offsets[(offsets.length - 1) / 2]
    : (offsets[offsets.length / 2 - 1] + offsets[offsets.length / 2]) / 2;
  const agreeing = valid.length > 2
    ? valid.filter(answer => Math.abs(answer.world - answer.tick - middle) <= FAR_ANSWER_MS)
    : valid;
  const kept = agreeing.length ? agreeing : valid;
  const fast = kept.filter(answer => answer.trip <= SLOW_ANSWER_MS);
  const best = (fast.length ? fast : kept).reduce((a, b) => (b.trip < a.trip ? b : a));

  return best.world - best.tick;
};
