import { describe, expect, it } from 'vitest';
import { MAX_UPLOADS, SMALL_UPLOAD } from '../../src/core/webrtc/config.ts';
import { nextUpload } from '../../src/core/webrtc/nextUpload.ts';
import type { Session } from '../../src/core/webrtc/types.ts';
import { uploadTurn } from '../../src/core/webrtc/uploadTurn.ts';

const BIG = SMALL_UPLOAD + 1;

describe('nextUpload', () => {
  it('takes the first one, up to the most at once', () => {
    expect(nextUpload([], [])).toBe(-1);
    expect(nextUpload([10, 20], [])).toBe(0);
    expect(nextUpload([BIG, 20], [])).toBe(0);
    expect(nextUpload([10], [20])).toBe(0);
    expect(nextUpload([10], Array.from({ length: MAX_UPLOADS }, () => 1))).toBe(-1);
  });

  it('sends one big file at a time, small ones beside it', () => {
    expect(nextUpload([BIG, BIG], [BIG])).toBe(-1);
    expect(nextUpload([BIG, 10, 20], [BIG])).toBe(1);
    expect(nextUpload([BIG], [10])).toBe(0);
  });
});

describe('uploadTurn', () => {
  // Files of `sizes` asked for at once: which of them started, in the order they did, and what ends each.
  const queue = (session: Session, sizes: number[]) => {
    const started: number[] = [];
    const end = new Map<number, () => void>();

    sizes.forEach((size, i) => void uploadTurn(session, size).then((finished) => {
      started.push(i);
      end.set(i, finished);
    }));

    const finish = async (i: number) => {
      end.get(i)?.();
      await Promise.resolve();
    };

    return { started, finish, settled: () => new Promise(resolve => setTimeout(resolve)) };
  };

  it('goes in the order chosen, a small one past a big one that waits', async () => {
    const { started, finish, settled } = queue({} as Session, [BIG, BIG, 1, 2, 3]);

    await settled();
    expect(started).toEqual([0, 2]);
    await finish(2);
    await settled();
    expect(started).toEqual([0, 2, 3]);
    await finish(0);
    await settled();
    expect(started).toEqual([0, 2, 3, 1]);
    await finish(3);
    await finish(1);
    await settled();
    expect(started).toEqual([0, 2, 3, 1, 4]);
  });

  it('ends once, however often it is told', async () => {
    const { started, finish, settled } = queue({} as Session, [1, 1, 1, 1]);

    await settled();
    await finish(0);
    await finish(0);
    await settled();
    expect(started).toEqual([0, 1, 2]);
  });

  it('never waits for another connection\'s files', async () => {
    const one = queue({} as Session, [BIG, BIG]);
    const other = queue({} as Session, [BIG]);

    await one.settled();
    expect(one.started).toEqual([0]);
    expect(other.started).toEqual([0]);
  });
});
