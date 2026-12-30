import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deviceFacts } from '../../src/core/speech/deviceFacts.ts';
import { speechPool } from '../../src/core/speech/speechPool.ts';
import { SpeechTurn } from '../../src/core/speech/SpeechTurn.ts';

const made = vi.hoisted(() => ({ workers: 0, ended: 0 }));

vi.mock('../../src/core/speech/deviceFacts.ts', () => ({ deviceFacts: vi.fn() }));
vi.mock('../../src/core/speech/speechModels.ts', () => ({ speechModels: { read: () => Promise.resolve(new Blob()) } }));
vi.mock('../../src/core/speech/createSpeechWorker.ts', () => ({
  createSpeechWorker: () => {
    made.workers += 1;

    return {
      start: () => Promise.resolve(null),
      stop: () => Promise.resolve(null),
      end: () => {
        made.ended += 1;
      },
    };
  },
}));

const tick = () => new Promise((resolve) => {
  setTimeout(resolve);
});

// Work that goes on until it is let end, or has to give way. Says what became of it.
const work = (turn: SpeechTurn) => {
  const state = { begun: false, over: () => false, end: () => {} };
  const done = speechPool.use(turn, (_, isOver) => new Promise<string>((resolve) => {
    const timer = setInterval(() => {
      if (isOver()) {
        clearInterval(timer);
        resolve('gave way');
      }
    }, 1);

    Object.assign(state, {
      begun: true,
      over: isOver,
      end: () => {
        clearInterval(timer);
        resolve('done');
      },
    });
  }));

  return Object.assign(state, { done });
};

const device = (cores: number) => vi.mocked(deviceFacts).mockReturnValue({ cores, phone: false, memory: 8 });

describe('speechPool', () => {
  beforeEach(async () => {
    vi.stubGlobal('window', globalThis);
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    // The workers of the test before are ended.
    await speechPool.use(SpeechTurn.Asked, () => Promise.resolve(null));
    vi.runAllTimers();
    vi.useRealTimers();
    made.workers = 0;
  });

  it('uses a worker again, one at a time for each sound', async () => {
    device(8);
    await speechPool.use(SpeechTurn.Asked, () => Promise.resolve(null));
    await speechPool.use(SpeechTurn.ByItself, () => Promise.resolve(null));
    expect(made.workers).toBe(1);
  });

  it('takes the worker of what goes on by itself for what is asked for', async () => {
    device(8);

    const idle = work(SpeechTurn.ByItself);

    await tick();

    const asked = work(SpeechTurn.Asked);

    expect(await idle.done).toBe('gave way');
    await tick();
    expect(asked.begun).toBe(true);
    asked.end();
    expect(await asked.done).toBe('done');
    expect(made.workers).toBe(1);
  });

  it('gives a message a worker of its own while a film is written', async () => {
    device(8);

    const film = work(SpeechTurn.Long);

    await tick();

    const asked = work(SpeechTurn.Asked);

    await tick();
    expect([asked.begun, film.over(), made.workers]).toEqual([true, false, 2]);
    asked.end();
    film.end();
    expect(await Promise.all([asked.done, film.done])).toEqual(['done', 'done']);
  });

  it('takes a film\'s where there can be only one, and the film goes on after it', async () => {
    device(2);

    const film = work(SpeechTurn.Long);

    await tick();

    const asked = work(SpeechTurn.Asked);

    expect(await film.done).toBe('gave way');

    const again = work(SpeechTurn.Long);

    await tick();
    expect([asked.begun, again.begun]).toEqual([true, false]);
    asked.end();
    await asked.done;
    await tick();
    expect([again.begun, made.workers]).toEqual([true, 1]);
    again.end();
    expect(await again.done).toBe('done');
  });

  it('lets a message pass a second film that waits', async () => {
    device(2);

    const first = work(SpeechTurn.Asked);

    await tick();

    const film = work(SpeechTurn.Long);
    const second = work(SpeechTurn.Asked);

    await tick();
    first.end();
    await first.done;
    await tick();
    expect([film.begun, second.begun]).toEqual([false, true]);
    second.end();
    await second.done;
    await tick();
    film.end();
    expect(await film.done).toBe('done');
  });
});
