import { expect, it } from 'vitest';
import { randomRun } from './harness/randomRun.ts';

// A few short runs each time. More of them, longer ones, or one that failed again:
//   SEEDS=1-200 STEPS=2000 npx vitest run --project devices random
const [first, last = first] = (process.env.SEEDS ?? '1-4').split('-').map(Number);
const steps = Number(process.env.STEPS ?? 80);
const seeds = Array.from({ length: last - first + 1 }, (_, i) => first + i);

it.each(seeds)('whatever two people do and whatever breaks, their chats agree in the end (seed %i)', async (seed) => {
  expect(await randomRun(seed, steps)).toBeNull();
}, 10_000 + steps * 100);
