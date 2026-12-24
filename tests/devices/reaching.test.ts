import { describe, expect, it } from 'vitest';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { Fault } from './harness/createNetwork.ts';
import { createPair, MINUTE, type Pair, type Side } from './harness/createPair.ts';

// Each connection swaps the secret mailbox the two reach each other at, in three steps (see startRotation). Whatever
// step it breaks at, and whichever app closes right then, each must still find the other.

const STEPS = [ControlType.Rotate, ControlType.RotateAck, ControlType.RotateDone];

// Only `side` asks, from apps just opened (nothing left over from before tries again on its own).
const canReach = async (pair: Pair, side: Side) => {
  await pair.anna.reload();
  await pair.boris.reload();
  side.do(app => app.selectConversation(side.chat));

  return pair.clock.until(pair.isConnected, MINUTE);
};

// Connects, and breaks at that step of the swap (null: only the apps close); `gone` close right then.
const breakSwap = async (pair: Pair, step: ControlType, fault: Fault | null, gone: Side[]) => {
  let broke = false;

  [pair.anna, pair.boris].forEach(side => side.do(app => app.selectConversation(null)));
  pair.network.cut();
  await pair.clock.pass(10);
  pair.network.watch((_from, data, label) => {
    if (label !== 'control' || (JSON.parse(data as string) as { t: ControlType }).t !== step) {
      return null;
    }

    pair.network.watch(null);
    broke = true;
    pair.clock.task(() => gone.forEach(side => side.close()));

    return fault;
  });
  pair.anna.do(app => app.selectConversation(pair.anna.chat));
  expect(await pair.clock.until(() => broke, 5 * MINUTE)).toBe(true);
  // What was on its way when they closed gets there.
  await pair.clock.pass(gone.length ? 1_000 : 0);

  for (const side of gone) {
    await side.open();
  }
};

describe('two contacts find each other again', () => {
  const GONE: [string, (pair: Pair) => Side[]][] = [
    ['nobody closes', () => []],
    ['one app closes', ({ anna }) => [anna]],
    ['the other app closes', ({ boris }) => [boris]],
    ['both close', ({ anna, boris }) => [anna, boris]],
  ];

  const WHEN: [string, Fault | null][] = [
    ['before it came', Fault.Before],
    ['after it came', Fault.After],
    ['as it came', null],
  ];

  it.each(STEPS.flatMap(step => WHEN.flatMap(([when, fault]) => (
    GONE.map(([name, gone]) => ({ step, at: ControlType[step], when, fault, name, gone }))))))(
    'after the swap broke at $at $when, as $name',
    async ({ step, fault, gone }) => {
      for (const name of ['anna', 'boris'] as const) {
        const pair = await createPair();

        await breakSwap(pair, step, fault, gone(pair));
        expect(await canReach(pair, pair[name]), `${name} asks`).toBe(true);
      }
    },
  );

  it('after it broke many times in a row', async () => {
    for (const step of STEPS) {
      for (const name of ['anna', 'boris'] as const) {
        const pair = await createPair();

        for (let i = 0; i < 5; i += 1) {
          await breakSwap(pair, step, Fault.Before, []);
        }

        expect(await canReach(pair, pair[name]), `${ControlType[step]}, ${name} asks`).toBe(true);
      }
    }
  });
});
