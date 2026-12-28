import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerPage } from '../../src/core/worker/answerPage.ts';
import { askWorker } from '../../src/core/worker/askWorker.ts';
import type { TellPage } from '../../src/core/worker/types.ts';

// A page and a worker made for one question, each hearing the other a moment later.
const createWorker = <Told>(job: (question: string, tell: TellPage<Told>) => Promise<string>) => {
  const scope = { onmessage: null as ((event: object) => void) | null, postMessage: (data: object) => later(data) };
  const page = {
    onmessage: null as ((event: object) => void) | null,
    onerror: null,
    postMessage: (data: unknown) => void Promise.resolve().then(() => page.terminate.mock.calls.length
      || scope.onmessage?.({ data })),
    terminate: vi.fn(),
  };

  const later = (data: object) => void Promise.resolve().then(() => page.terminate.mock.calls.length
    || page.onmessage?.({ data }));

  vi.stubGlobal('self', scope);
  answerPage(job);
  vi.unstubAllGlobals();

  return page;
};

afterEach(() => vi.unstubAllGlobals());

describe('a worker made for one question', () => {
  it('answers, or says why not, and is stopped after', async () => {
    const good = createWorker(async question => `${question}!`);
    const bad = createWorker(async () => {
      throw new Error('No');
    });

    expect(await askWorker(() => good as unknown as Worker, 'Hi')).toBe('Hi!');
    await expect(askWorker(() => bad as unknown as Worker, 'Hi')).rejects.toThrow('No');
    expect([good, bad].map(({ terminate }) => terminate.mock.calls.length)).toEqual([1, 1]);
  });

  it('tells the page things on the way, and goes on only once each is dealt with, in order', async () => {
    const said: string[] = [];
    const worker = createWorker<string>(async (question, tell) => {
      const first = tell('one').then(() => said.push('worker: one done'));
      const second = tell('two').then(() => said.push('worker: two done'));

      await Promise.all([first, second]);

      return question;
    });

    await askWorker<string, string>(() => worker as unknown as Worker, 'Hi', {
      hear: async (told) => {
        said.push(`page: ${told}`);
        await new Promise(resolve => setTimeout(resolve, told === 'one' ? 10 : 0));
        said.push(`page: ${told} dealt with`);
      },
    });
    expect(said.filter(text => text.startsWith('page'))).toEqual([
      'page: one',
      'page: one dealt with',
      'page: two',
      'page: two dealt with',
    ]);
    expect(said.indexOf('worker: one done')).toBeGreaterThan(said.indexOf('page: one dealt with'));
    expect(said.indexOf('worker: two done')).toBeGreaterThan(said.indexOf('page: two dealt with'));
  });

  it('stops when the page can\'t deal with it, or doesn\'t want the answer any more', async () => {
    const forEver = async (_: string, tell: TellPage<string>) => {
      await tell('one');

      return new Promise<string>(() => undefined);
    };

    const full = createWorker<string>(forEver);
    const stopped = createWorker<string>(forEver);
    const never = vi.fn();
    const stopping = new AbortController();

    await expect(askWorker<string, string>(() => full as unknown as Worker, 'Hi', {
      hear: () => {
        throw new Error('No room');
      },
    })).rejects.toThrow('No room');

    const asked = askWorker<string, string>(() => stopped as unknown as Worker, 'Hi', { signal: stopping.signal });

    stopping.abort(new Error('Not wanted'));
    await expect(asked).rejects.toThrow('Not wanted');
    await expect(askWorker(never, 'Hi', { signal: stopping.signal })).rejects.toThrow('Not wanted');
    expect(never).not.toHaveBeenCalled();
    expect([full, stopped].map(({ terminate }) => terminate.mock.calls.length)).toEqual([1, 1]);
  });
});
