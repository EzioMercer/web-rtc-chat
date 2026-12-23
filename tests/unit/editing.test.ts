import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validMessages } from '../../src/core/backup/validMessages.ts';
import { canEdit } from '../../src/core/chat/canEdit.ts';
import { fitsPart } from '../../src/core/chat/fitsPart.ts';
import { makeEdit } from '../../src/core/chat/makeEdit.ts';
import { needsCare } from '../../src/core/chat/needsCare.ts';
import {
  type ChatState,
  type FileMessage,
  FileStatus,
  type Message,
  MessageAuthor,
  MessageKind,
  NoteType,
  type TextMessage,
} from '../../src/core/chat/types.ts';
import { parseControl } from '../../src/core/webrtc/parseControl.ts';
import { AckOf, ControlType } from '../../src/core/webrtc/types.ts';
import { messageActions } from '../../src/features/chat/MessageList/messageActions.ts';
import { MessageAction } from '../../src/features/chat/MessageMenu/MessageAction.ts';
import {
  chatReducer,
  messageDelivered,
  messageEdited,
  messageQueued,
  peerTextReceived,
} from '../../src/store/chat/chatSlice.ts';
import { replyField } from '../../src/store/chat/replyField.ts';
import {
  chatForgotten,
  draftChanged,
  editEnded,
  editStarted,
  replyStarted,
  uiReducer,
} from '../../src/store/ui/uiSlice.ts';

const NOW = 1_800_000_000_000;
const K = 'c1';
const PARK = 'Meet at 5 near the park';

const parse = (value: unknown) => parseControl(JSON.stringify(value));

const empty = (): ChatState => ({ conversations: {}, unread: {}, waiting: {}, gaps: {}, pins: {}, seen: {} });

const run = (state: ChatState, ...actions: Parameters<typeof chatReducer>[1][]) => actions.reduce(chatReducer, state);

const byId = (state: ChatState, id: string) => state.conversations[K]?.find(message => message.id === id);

const textOfId = (state: ChatState, id: string) => (byId(state, id) as TextMessage).text;

// Ours, confirmed (✓✓), with a reply of theirs to its words "near the park" and one to all of it.
const withReplies = () => run(
  empty(),
  messageQueued({ key: K, id: 'm', text: PARK }),
  messageDelivered({ key: K, id: 'm' }),
  peerTextReceived({ key: K, id: 'p.r1', text: 'Which park?', replyTo: 'm', part: { text: 'near the park', at: 10 } }),
  peerTextReceived({ key: K, id: 'p.r2', text: 'OK', replyTo: 'm' }),
);

const edit = (state: ChatState, after: string, v?: number, id = 'm') => {
  const before = (byId(state, id) as TextMessage).text;

  return run(state, messageEdited({ key: K, id, changes: makeEdit(before, after), v, at: NOW + 1 }));
};

vi.mock('../../src/core/time/stamp.ts', () => ({ stamp: () => ({ at: Date.now() }) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('what can be edited', () => {
  const text = (extra: Partial<TextMessage> = {}): TextMessage => ({
    kind: MessageKind.Text,
    id: 't',
    from: MessageAuthor.Me,
    text: 'Hi',
    at: 1,
    ...extra,
  });

  const file = (extra: Partial<FileMessage> = {}): FileMessage => ({
    kind: MessageKind.File,
    id: 'f',
    from: MessageAuthor.Me,
    name: 'a.jpg',
    size: 1,
    mime: 'image/jpeg',
    url: null,
    transferred: 1,
    status: FileStatus.Done,
    at: 1,
    ...extra,
  });

  it('our texts and our files\' captions', () => {
    expect(canEdit(text())).toBe(true);
    expect(canEdit(file({ caption: 'Look' }))).toBe(true);
  });

  it('not theirs, the app\'s notes, a file without a caption, voice or video, forwarded ones, markers', () => {
    expect(canEdit(text({ from: MessageAuthor.Peer }))).toBe(false);
    expect(canEdit(text({ from: MessageAuthor.System, text: '', notice: { key: 'notice.connected' } }))).toBe(false);
    expect(canEdit(file())).toBe(false);
    expect(canEdit(file({ caption: 'x', note: { type: NoteType.Voice, duration: 1 } }))).toBe(false);
    expect(canEdit(text({ forwarded: true }))).toBe(false);
    expect(canEdit(file({ caption: 'x', forwarded: true }))).toBe(false);
    expect(canEdit({ kind: MessageKind.Deleted, id: 'd', from: MessageAuthor.Me, at: 1 })).toBe(false);
    expect(canEdit(undefined)).toBe(false);
  });

  it('the menu offers Edit after Reply, and not where nothing can be sent (blocked)', () => {
    expect(messageActions(text(), true).slice(0, 2)).toEqual([MessageAction.Reply, MessageAction.Edit]);
    expect(messageActions(text({ pending: true }), true)).toContain(MessageAction.Edit);
    expect(messageActions(text(), false)).not.toContain(MessageAction.Edit);
    expect(messageActions(text({ from: MessageAuthor.Peer }), true)).not.toContain(MessageAction.Edit);
    expect(messageActions(file({ caption: 'x', status: FileStatus.Failed }), true)).not.toContain(MessageAction.Edit);
  });
});

describe('an edit of ours', () => {
  it('changes the words, counts it, keeps it to send and puts the message on the waiting list', () => {
    const state = edit(withReplies(), 'Meet tomorrow at 5 near the park', 1);
    const message = byId(state, 'm') as TextMessage;

    expect(message.text).toBe('Meet tomorrow at 5 near the park');
    expect(message.edited).toBe(1);
    expect(message.editedAt).toBe(NOW + 1);
    expect(message.edits).toEqual([{ v: 1, changes: [{ at: 5, cut: '', add: 'tomorrow ' }] }]);
    expect(state.waiting[K]).toContain('m');
    expect(needsCare(message, NOW)).toBe(true);
  });

  it('moves the place of a reply to some of its words, in the same step', () => {
    const state = edit(withReplies(), 'Meet tomorrow at 5 near the park', 1);
    const reply = byId(state, 'p.r1') as TextMessage;

    expect(reply.part).toEqual({ text: 'near the park', at: 19 });
    expect(fitsPart(textOfId(state, 'm'), reply.part!)).toBe(true);
    expect((byId(state, 'p.r2') as TextMessage).part).toBeUndefined();
  });

  it('an edit of those words leaves the reply its words, without a place', () => {
    const state = edit(withReplies(), 'Meet at 5 near the big park', 1);

    expect((byId(state, 'p.r1') as TextMessage).part).toEqual({ text: 'near the park' });
  });

  it('the next number only: one made already or out of turn changes nothing', () => {
    const once = edit(withReplies(), 'Meet at 6 near the park', 1);

    expect(edit(once, 'Meet at 7 near the park', 1)).toBe(once);
    expect(edit(once, 'Meet at 7 near the park', 3)).toBe(once);
    expect(textOfId(edit(once, 'Meet at 7 near the park', 2), 'm')).toBe('Meet at 7 near the park');
  });

  it('changes that don\'t fit the words, or leave none, change nothing', () => {
    const state = withReplies();

    expect(run(state, messageEdited({ key: K, id: 'm', changes: [{ at: 0, cut: 'Nope', add: 'x' }], v: 1, at: 1 })))
      .toBe(state);
    expect(edit(state, '   ', 1)).toBe(state);
  });

  it('their confirmation drops the edits up to its number; the waiting list follows', () => {
    let state = edit(withReplies(), 'Meet at 6 near the park', 1);

    state = edit(state, 'Meet at 7 near the park', 2);
    state = run(state, messageDelivered({ key: K, id: 'm', of: AckOf.Edit, v: 1 }));
    expect((byId(state, 'm') as TextMessage).edits?.map(step => step.v)).toEqual([2]);
    expect(state.waiting[K]).toContain('m');
    state = run(state, messageDelivered({ key: K, id: 'm', of: AckOf.Edit, v: 2 }));
    expect((byId(state, 'm') as TextMessage).edits).toBeUndefined();
    expect(state.waiting[K] ?? []).not.toContain('m');
  });

  it('one that never left (◷): only its words, no number, no mark, nothing to send', () => {
    let state = run(empty(), messageQueued({ key: K, id: 'w', text: 'Hello' }));

    state = edit(state, 'Hello there', undefined, 'w');

    const message = byId(state, 'w') as TextMessage;

    expect(message.text).toBe('Hello there');
    expect(message.edited).toBeUndefined();
    expect(message.editedAt).toBeUndefined();
    expect(message.edits).toBeUndefined();
  });
});

describe('an edit of theirs', () => {
  const theirs = () => run(
    empty(),
    peerTextReceived({ key: K, id: 'p.t', text: PARK }),
    messageQueued({ key: K, id: 'q', text: 'Which park?', replyTo: 'p.t', part: { text: 'near the park', at: 10 } }),
  );

  it('is made in turn, moves our reply\'s place, and keeps nothing to send', () => {
    const state = edit(theirs(), 'Meet tomorrow at 5 near the park', 1, 'p.t');
    const message = byId(state, 'p.t') as TextMessage;

    expect(message.text).toBe('Meet tomorrow at 5 near the park');
    expect(message.edited).toBe(1);
    expect(message.edits).toBeUndefined();
    expect((byId(state, 'q') as TextMessage).part).toEqual({ text: 'near the park', at: 19 });
  });

  it('never of one shown as forwarded: someone else\'s words', () => {
    const state = run(empty(), peerTextReceived({ key: K, id: 'p.f', text: 'Not mine', forwarded: true }));

    expect(edit(state, 'Changed', 1, 'p.f')).toBe(state);
  });

  it('never without a number', () => {
    const state = theirs();

    expect(edit(state, 'Changed', undefined, 'p.t')).toBe(state);
  });

  it('a text sent again with its number comes edited', () => {
    const state = run(empty(), peerTextReceived({ key: K, id: 'p.e', text: 'Now', edited: 3 }));
    const message = byId(state, 'p.e') as TextMessage;

    expect(message.edited).toBe(3);
    expect(message.editedAt).toBe(NOW);
  });
});

describe('replies and versions', () => {
  it('a reply says which version it answered, and travels with it', () => {
    let state = edit(withReplies(), 'Meet at 6 near the park', 1);

    state = run(state, messageQueued({ key: K, id: 'r', text: 'Yes', replyTo: 'm', version: 1 }));

    const reply = byId(state, 'r') as TextMessage;

    expect(reply.version).toBe(1);
    expect(replyField(reply)).toEqual({ replyTo: 'p.m', version: 1 });
  });

  it('a reply to an earlier version keeps its words without their place', () => {
    const state = run(
      edit(withReplies(), 'Meet at 5 near the old park', 1),
      peerTextReceived({ key: K, id: 'p.late', text: '?', replyTo: 'm', part: { text: 'Meet', at: 0 } }),
    );

    expect((byId(state, 'p.late') as TextMessage).part).toEqual({ text: 'Meet' });
  });

  it('a reply to the version there is needs its words exactly there', () => {
    const state = run(
      edit(withReplies(), 'Meet at 5 near the old park', 1),
      peerTextReceived({ key: K, id: 'p.ok', text: '?', replyTo: 'm', version: 1, part: { text: 'old park', at: 19 } }),
      peerTextReceived({ key: K, id: 'p.no', text: '?', replyTo: 'm', version: 1, part: { text: 'Meet' } }),
    );

    expect((byId(state, 'p.ok') as TextMessage).part).toEqual({ text: 'old park', at: 19 });
    expect((byId(state, 'p.no') as TextMessage).part).toBeUndefined();
  });
});

describe('what travels', () => {
  const changes = [{ at: 5, cut: '', add: 'tomorrow ' }];

  it('an edit: its message, number and changes, nothing else', () => {
    expect(parse({ t: ControlType.Edit, id: 'm1', v: 2, changes, extra: 1 }))
      .toEqual({ t: ControlType.Edit, id: 'm1', v: 2, changes });
    expect(parse({ t: ControlType.Edit, id: 'm1', v: 1, changes: [{ at: 0, cut: 'a', add: 'b', x: 1 }] }))
      .toEqual({ t: ControlType.Edit, id: 'm1', v: 1, changes: [{ at: 0, cut: 'a', add: 'b' }] });
  });

  it('drops an odd edit whole', () => {
    [
      { id: 'm1', v: 0, changes },
      { id: 'm1', v: 1.5, changes },
      { id: 'p.m1', v: 1, changes },
      { id: 'm1', v: 1, changes: [] },
      { id: 'm1', v: 1, changes: 'x' },
      { id: 'm1', v: 1, changes: [{ at: -1, cut: '', add: 'x' }] },
      { id: 'm1', v: 1, changes: [{ at: 0, cut: '', add: '' }] },
      { id: 'm1', v: 1, changes: [{ at: 0, cut: 3, add: 'x' }] },
      { id: 'm1', v: 1, changes: [{ at: 0, cut: '', add: 'x'.repeat(20_000) }] },
      { id: 'm1', v: 1, changes: [null] },
    ].forEach(value => expect(parse({ t: ControlType.Edit, ...value })).toBeNull());
  });

  it('an edit\'s Ack carries its number', () => {
    expect(parse({ t: ControlType.Ack, id: 'm1', of: AckOf.Edit, v: 3 }))
      .toEqual({ t: ControlType.Ack, id: 'm1', of: AckOf.Edit, v: 3 });
    expect(parse({ t: ControlType.Ack, id: 'm1', of: AckOf.Edit })).toBeNull();
  });

  it('a text and a caption with how many times they were edited; a reply with its version', () => {
    expect(parse({ t: ControlType.Text, id: 'a', text: 'hi', edited: 2, replyTo: 'p.x', version: 1 }))
      .toEqual({ t: ControlType.Text, id: 'a', text: 'hi', edited: 2, replyTo: 'p.x', version: 1 });
    expect(parse({ t: ControlType.Text, id: 'a', text: 'hi', edited: 0, version: 1 }))
      .toEqual({ t: ControlType.Text, id: 'a', text: 'hi' });
    expect(parse({ t: ControlType.FileOffer, id: 'f', name: 'a', size: 1, mime: 'x', caption: 'c', edited: 1 }))
      .toEqual({ t: ControlType.FileOffer, id: 'f', name: 'a', size: 1, mime: 'x', caption: 'c', edited: 1 });
    expect(parse({ t: ControlType.FileOffer, id: 'f', name: 'a', size: 1, mime: 'x', edited: 1 }))
      .toEqual({ t: ControlType.FileOffer, id: 'f', name: 'a', size: 1, mime: 'x' });
  });
});

describe('saved and in backups', () => {
  it('keeps edited messages with their edits, and drops odd ones', () => {
    const good: Message = {
      kind: MessageKind.Text,
      id: 'm',
      from: MessageAuthor.Me,
      text: 'x',
      at: 1,
      edited: 2,
      editedAt: 5,
      edits: [{ v: 2, changes: [{ at: 0, cut: 'y', add: 'x' }] }],
    };

    expect(validMessages([good])).toEqual([good]);
    expect(validMessages([{ ...good, edited: -1 }])).toEqual([]);
    expect(validMessages([{ ...good, edits: [{ v: 1, changes: [{ at: 0 }] }] }])).toEqual([]);
    expect(validMessages([{ ...good, version: 1 }])).toEqual([]);
    expect(validMessages([{ ...good, replyTo: 'a', version: 1 }])).toHaveLength(1);
  });
});

describe('the box while editing', () => {
  const start = uiReducer(undefined, { type: 'init' });

  it('starts with the message\'s words and gives back what was written when it ends', () => {
    let state = uiReducer(start, draftChanged({ key: K, text: 'half a thought' }));

    state = uiReducer(state, editStarted({ key: K, id: 'm', text: PARK }));
    expect(state.drafts[K]).toBe(PARK);
    state = uiReducer(state, draftChanged({ key: K, text: 'Meet at 6' }));
    state = uiReducer(state, editEnded(K));
    expect(state.drafts[K]).toBe('half a thought');
    expect(state.editing[K]).toBeUndefined();
  });

  it('an empty box stays empty after', () => {
    let state = uiReducer(start, editStarted({ key: K, id: 'm', text: PARK }));

    state = uiReducer(state, editEnded(K));
    expect(state.drafts[K]).toBeUndefined();
  });

  it('editing ends a reply for good; a reply ends editing, the text given back', () => {
    let state = uiReducer(start, draftChanged({ key: K, text: 'mine' }));

    state = uiReducer(state, replyStarted({ key: K, id: 'x' }));
    state = uiReducer(state, editStarted({ key: K, id: 'm', text: PARK }));
    expect(state.replying[K]).toBeUndefined();
    state = uiReducer(state, editEnded(K));
    expect(state.replying[K]).toBeUndefined();
    state = uiReducer(state, editStarted({ key: K, id: 'm', text: PARK }));
    state = uiReducer(state, replyStarted({ key: K, id: 'y' }));
    expect(state.editing[K]).toBeUndefined();
    expect(state.drafts[K]).toBe('mine');
    expect(state.replying[K]).toEqual({ id: 'y' });
  });

  it('editing another message keeps the text from before the first', () => {
    let state = uiReducer(start, draftChanged({ key: K, text: 'mine' }));

    state = uiReducer(state, editStarted({ key: K, id: 'a', text: 'A' }));
    state = uiReducer(state, editStarted({ key: K, id: 'b', text: 'B' }));
    expect(state.drafts[K]).toBe('B');
    state = uiReducer(state, editEnded(K));
    expect(state.drafts[K]).toBe('mine');
  });

  it('a chat forgotten forgets its edit too', () => {
    let state = uiReducer(start, editStarted({ key: K, id: 'm', text: PARK }));

    state = uiReducer(state, chatForgotten(K));
    expect(state.editing[K]).toBeUndefined();
    expect(state.drafts[K]).toBeUndefined();
  });
});
