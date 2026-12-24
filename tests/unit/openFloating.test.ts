import { beforeEach, describe, expect, it, vi } from 'vitest';
import { closeFloat } from '../../src/core/floating/closeFloat.ts';
import { openFloat } from '../../src/core/floating/openFloat.ts';
import { callActive, callEnded, callStarted } from '../../src/store/call/callSlice.ts';
import { CallStatus } from '../../src/store/call/types.ts';
import { theirVideo } from '../../src/store/call/theirVideo.ts';
import { store } from '../../src/store/store.ts';
import { openFloating } from '../../src/store/thunks/call/openFloating.ts';

vi.mock('../../src/core/floating/openFloat.ts', () => ({ openFloat: vi.fn() }));
vi.mock('../../src/core/floating/closeFloat.ts', () => ({ closeFloat: vi.fn() }));

const KEY = 'manual';

const notices = () => JSON.stringify(store.getState().chat).split('notice.floatFailed').length - 1;

const call = (video = true) => {
  store.dispatch(callEnded());
  store.dispatch(callStarted({ key: KEY, status: CallStatus.Outgoing, video, echoGuard: false }));
  store.dispatch(callActive());
};

beforeEach(() => {
  vi.mocked(openFloat).mockReset().mockResolvedValue(undefined);
  vi.mocked(closeFloat).mockReset();
  call();
});

describe('the floating window', () => {
  it('is known to be open, until it is closed', async () => {
    await store.dispatch(openFloating());
    expect(store.getState().call.floating).toBe(true);

    // Not a second one.
    await store.dispatch(openFloating());
    expect(openFloat).toHaveBeenCalledTimes(1);

    vi.mocked(openFloat).mock.calls[0][0]();
    expect(store.getState().call.floating).toBe(false);
  });

  it('needs a call', async () => {
    store.dispatch(callEnded());
    await store.dispatch(openFloating());
    expect(openFloat).not.toHaveBeenCalled();
  });

  it('closes when the call ended while it opened', async () => {
    vi.mocked(openFloat).mockImplementation(async () => {
      store.dispatch(callEnded());
    });
    await store.dispatch(openFloating());
    expect(closeFloat).toHaveBeenCalledTimes(1);
    expect(store.getState().call.floating).toBe(false);
  });

  it('that can\'t be had is told in the chat, but not when the browser tried by itself', async () => {
    vi.mocked(openFloat).mockRejectedValue(new Error('no'));
    await store.dispatch(openFloating(true));
    expect(notices()).toBe(0);

    await store.dispatch(openFloating());
    expect(notices()).toBe(1);
    expect(store.getState().call.floating).toBe(false);
  });

  it('is offered only for a video, in a call that was answered', () => {
    expect(theirVideo(store.getState().call)).toBe(true);

    call(false);
    expect(theirVideo(store.getState().call)).toBe(false);

    store.dispatch(callEnded());
    store.dispatch(callStarted({ key: KEY, status: CallStatus.Outgoing, video: true, echoGuard: false }));
    expect(theirVideo(store.getState().call)).toBe(false);
  });
});
