import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_BATCH_BYTES } from '../../src/core/webrtc/config.ts';
import { sendKept } from '../../src/core/webrtc/sendKept.ts';
import { splitBatches } from '../../src/core/webrtc/splitBatches.ts';
import { sessions } from '../../src/core/webrtc/state.ts';
import { ControlType, type KeptSignal, type Session } from '../../src/core/webrtc/types.ts';
import { changesDelivered } from '../../src/store/chat/chatSlice.ts';
import { chatDeleteConfirmed } from '../../src/store/thunks/chat/chatDeleteConfirmed.ts';
import { saveChatNow } from '../../src/store/thunks/chat/saveChatNow.ts';
import { batchConfirmed } from '../../src/store/thunks/session/batchConfirmed.ts';
import { receiveBatch } from '../../src/store/thunks/session/receiveBatch.ts';
import { receiveChange } from '../../src/store/thunks/session/receiveChange.ts';

vi.mock('../../src/store/thunks/chat/saveChatNow.ts', () => ({ saveChatNow: vi.fn() }));
vi.mock('../../src/store/thunks/session/receiveChange.ts', () => ({ receiveChange: vi.fn() }));
vi.mock('../../src/store/thunks/chat/chatDeleteConfirmed.ts', () => ({ chatDeleteConfirmed: vi.fn() }));

const K = 'c1';

const text = (id: string, words = id): KeptSignal => ({ t: ControlType.Text, id, text: words });

const open = () => {
  const send = vi.fn<(data: string) => void>();
  const session = {
    key: K,
    channel: { readyState: 'open', send },
    outbox: [],
    lastBatch: 0,
    unconfirmed: new Map(),
  } as unknown as Session;

  sessions.set(K, session);

  return { session, sent: () => send.mock.calls.map(([data]) => JSON.parse(data) as unknown) };
};

const close = (session: Session) => {
  (session.channel as unknown as { readyState: string }).readyState = 'closed';
};

// Runs a thunk whose own dispatches are only recorded (what they return is what the mocks do).
const run = (thunk: unknown) => {
  const dispatch = vi.fn((action: unknown) => action);

  return { dispatch, done: (thunk as (d: typeof dispatch) => unknown)(dispatch) };
};

beforeEach(() => {
  vi.mocked(saveChatNow).mockReset().mockReturnValue(Promise.resolve(true) as never);
  vi.mocked(receiveChange).mockReset().mockReturnValue(undefined as never);
  vi.mocked(chatDeleteConfirmed).mockReset();
});

afterEach(() => sessions.clear());

describe('sending changes of the chat', () => {
  it('all that is sent in one go is one batch, in order; the next one gets the next number', async () => {
    const { session, sent } = open();

    expect([text('a'), text('b')].map(signal => sendKept(K, signal))).toEqual([true, true]);
    expect(sent()).toEqual([]);
    await Promise.resolve();
    expect(sent()).toEqual([{ t: ControlType.Batch, n: 1, items: [text('a'), text('b')] }]);

    sendKept(K, text('c'));
    await Promise.resolve();
    expect(sent()[1]).toEqual({ t: ControlType.Batch, n: 2, items: [text('c')] });
    expect([...session.unconfirmed.keys()]).toEqual([1, 2]);
  });

  it('takes nothing without an open connection, and drops what one closed before sending', async () => {
    expect(sendKept(K, text('a'))).toBe(false);

    const { session, sent } = open();

    sendKept(K, text('a'));
    close(session);
    await Promise.resolve();
    expect(sent()).toEqual([]);
    expect(session.unconfirmed.size).toBe(0);
    expect(sendKept(K, text('b'))).toBe(false);
  });

  it('splits what is too long for one, losing and reordering nothing', () => {
    // Three bytes each: counted as they travel, not as characters.
    const long = '字'.repeat(6000);
    const signals = Array.from({ length: 10 }, (_, i) => text(`m${i}`, long));
    const batches = splitBatches(signals);

    expect(batches.flat()).toEqual(signals);
    expect(batches.length).toBe(4);
    batches.forEach(items => expect(new TextEncoder().encode(JSON.stringify(items)).length)
      .toBeLessThan(MAX_BATCH_BYTES + 1024));

    const huge = text('huge', 'x'.repeat(MAX_BATCH_BYTES * 2));

    expect(splitBatches([text('a'), huge, text('b')])).toEqual([[text('a')], [huge], [text('b')]]);
    expect(splitBatches([])).toEqual([]);
  });
});

describe('a batch of theirs', () => {
  const batch = { t: ControlType.Batch as const, n: 7, items: [text('a'), text('b')] };

  it('is confirmed once, after every change is made and the chat is saved', async () => {
    const { session, sent } = open();

    let saved: (ok: boolean) => void = () => undefined;

    vi.mocked(saveChatNow).mockReturnValue(new Promise<boolean>((resolve) => {
      saved = resolve;
    }) as never);

    const { done } = run(receiveBatch(session, batch));

    await new Promise(resolve => setTimeout(resolve));
    expect(vi.mocked(receiveChange).mock.calls).toEqual([[K, text('a')], [K, text('b')]]);
    expect(saveChatNow).toHaveBeenCalledOnce();
    expect(sent()).toEqual([]);

    saved(true);
    await done;
    expect(sent()).toEqual([{ t: ControlType.Ack, n: 7 }]);
  });

  it('isn\'t confirmed when it couldn\'t be saved, or its connection is gone', async () => {
    const { session, sent } = open();

    vi.mocked(saveChatNow).mockReturnValueOnce(Promise.resolve(false) as never);
    await run(receiveBatch(session, batch)).done;
    expect(sent()).toEqual([]);

    close(session);
    await run(receiveBatch(session, batch)).done;
    expect(sent()).toEqual([]);
  });

  it('one that fails doesn\'t stop the others, but then none is confirmed', async () => {
    const { session, sent } = open();
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    vi.mocked(receiveChange).mockReturnValueOnce(Promise.reject(new Error('Not read')) as never);
    await run(receiveBatch(session, batch)).done;
    expect(receiveChange).toHaveBeenCalledTimes(2);
    expect(saveChatNow).toHaveBeenCalledOnce();
    expect(sent()).toEqual([]);
    log.mockRestore();
  });
});

describe('their confirmation', () => {
  it('takes off what that batch carried, once; an unknown number changes nothing', async () => {
    const { session } = open();

    sendKept(K, text('a'));
    await Promise.resolve();
    sendKept(K, text('b'));
    sendKept(K, { t: ControlType.ChatDelete, id: 'req' });
    await Promise.resolve();

    expect(run(batchConfirmed(session, 3)).dispatch).not.toHaveBeenCalled();
    expect(run(batchConfirmed(session, 1)).dispatch.mock.calls)
      .toEqual([[changesDelivered({ key: K, signals: [text('a')] })]]);
    expect(run(batchConfirmed(session, 1)).dispatch).not.toHaveBeenCalled();
    expect(chatDeleteConfirmed).not.toHaveBeenCalled();

    run(batchConfirmed(session, 2));
    expect(chatDeleteConfirmed).toHaveBeenCalledWith(K, 'req');
    expect(session.unconfirmed.size).toBe(0);
  });
});
