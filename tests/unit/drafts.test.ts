import { describe, expect, it } from 'vitest';
import {
  chatForgotten,
  draftChanged,
  replyEnded,
  replyStarted,
  uiReducer,
} from '../../src/store/ui/uiSlice.ts';

const start = uiReducer(undefined, { type: 'init' });

describe('drafts', () => {
  it('keeps each chat\'s text on its own', () => {
    let state = uiReducer(start, draftChanged({ key: 'a', text: 'Hello' }));

    state = uiReducer(state, draftChanged({ key: 'b', text: 'Other' }));
    expect(state.drafts).toEqual({ a: 'Hello', b: 'Other' });
  });

  it('keeps no entry for an empty box', () => {
    let state = uiReducer(start, draftChanged({ key: 'a', text: 'Hi' }));

    state = uiReducer(state, draftChanged({ key: 'a', text: '' }));
    expect(state.drafts).toEqual({});
  });

  it('leaves the text alone when a reply starts, changes or ends', () => {
    let state = uiReducer(start, draftChanged({ key: 'a', text: 'Typed' }));

    state = uiReducer(state, replyStarted({ key: 'a', id: 'm1' }));
    state = uiReducer(state, replyStarted({ key: 'a', id: 'm2' }));
    expect(state.drafts.a).toBe('Typed');
    state = uiReducer(state, replyEnded('a'));
    expect(state.drafts.a).toBe('Typed');
  });

  it('forgets a chat\'s text and reply, and only that chat\'s', () => {
    let state = uiReducer(start, draftChanged({ key: 'a', text: 'Gone' }));

    state = uiReducer(state, draftChanged({ key: 'b', text: 'Kept' }));
    state = uiReducer(state, replyStarted({ key: 'a', id: 'm1' }));
    state = uiReducer(state, replyStarted({ key: 'b', id: 'm2' }));
    state = uiReducer(state, chatForgotten('a'));
    expect(state.drafts).toEqual({ b: 'Kept' });
    expect(state.replying).toEqual({ b: { id: 'm2' } });
  });
});
