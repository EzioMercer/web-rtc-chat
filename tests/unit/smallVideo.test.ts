import { describe, expect, it } from 'vitest';
import { callActive, callEnded, callReducer, callStarted, smallVideoClosed } from '../../src/store/call/callSlice.ts';
import { CallStatus } from '../../src/store/call/types.ts';
import { conversationSelected } from '../../src/store/ui/uiSlice.ts';

const start = callStarted({ key: 'a', status: CallStatus.Outgoing, video: true, echoGuard: false });

const after = (...actions: Parameters<typeof callReducer>[1][]) => (
  actions.reduce(callReducer, undefined as ReturnType<typeof callReducer> | undefined)
);

describe('the small video over the other chats', () => {
  it('stays closed from chat to chat, until the call\'s own is opened', () => {
    const closed = [start, callActive(), smallVideoClosed()];

    expect(after(start, callActive())?.smallClosed).toBe(false);
    expect(after(...closed, conversationSelected('b'))?.smallClosed).toBe(true);
    expect(after(...closed, conversationSelected(null))?.smallClosed).toBe(true);
    expect(after(...closed, conversationSelected('a'))?.smallClosed).toBe(false);
  });

  it('is there again in the next call', () => {
    expect(after(start, smallVideoClosed(), callEnded(), start)?.smallClosed).toBe(false);
  });
});
