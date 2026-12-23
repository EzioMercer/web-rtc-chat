import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { validMessages } from '../../src/core/backup/validMessages.ts';
import { MAX_TEXT_CHARS } from '../../src/core/chat/config.ts';
import { fitsPart } from '../../src/core/chat/fitsPart.ts';
import { parsePart } from '../../src/core/chat/parsePart.ts';
import { type ChatState, FileStatus, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import { parseControl } from '../../src/core/webrtc/parseControl.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { trimPart } from '../../src/features/chat/SelectionReply/trimPart.ts';
import { answerOf } from '../../src/store/chat/answerOf.ts';
import {
  chatReducer,
  fileAdded,
  locationAdded,
  messageDeleted,
  messageQueued,
  peerTextReceived,
} from '../../src/store/chat/chatSlice.ts';
import { replyField } from '../../src/store/chat/replyField.ts';

const NOW = 1_800_000_000_000;
const K = 'c1';
const RENT = 'The rent is 900 a month with bills included.';
const PART = { text: '900 a month', at: 12 };

const parse = (value: unknown) => parseControl(JSON.stringify(value));

const empty = (): ChatState => ({ conversations: {}, unread: {}, waiting: {}, gaps: {}, pins: {}, seen: {} });

const run = (state: ChatState, ...actions: Parameters<typeof chatReducer>[1][]) => actions.reduce(chatReducer, state);

const byId = (state: ChatState, id: string) => state.conversations[K]?.find(message => message.id === id);

vi.mock('../../src/core/time/stamp.ts', () => ({ stamp: () => ({ at: Date.now() }) }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a part from the other side', () => {
  it('keeps words as ours sends them, at a place inside the longest text', () => {
    expect(parsePart(PART)).toEqual(PART);
    expect(parsePart({ ...PART, extra: 1 })).toEqual(PART);
    expect(parsePart({ text: 'x', at: MAX_TEXT_CHARS - 1 })).toEqual({ text: 'x', at: MAX_TEXT_CHARS - 1 });
  });

  it('drops anything else', () => {
    [
      null,
      'words',
      5,
      [],
      { at: 3 },
      { text: '', at: 0 },
      { text: '   ', at: 0 },
      { text: ' 900', at: 11 },
      { text: '900\n', at: 12 },
      { text: 5, at: 0 },
      { text: '900', at: -1 },
      { text: '900', at: 1.5 },
      { text: '900', at: '12' },
      { text: '900', at: Number.MAX_SAFE_INTEGER + 2 },
      { text: 'x', at: MAX_TEXT_CHARS },
      { text: 'x'.repeat(MAX_TEXT_CHARS + 1), at: 0 },
    ].forEach(value => expect(parsePart(value)).toBeUndefined());
  });

  it('keeps words without a place: the message was edited since (see ReplyPart)', () => {
    expect(parsePart({ text: '900' })).toEqual({ text: '900' });
    expect(parsePart({ text: ' 900' })).toBeUndefined();
  });

  it('goes with the message it is a part of, on a text, a location and a file', () => {
    expect(parse({ t: ControlType.Text, id: 'a', text: 'hi', replyTo: 'p.x', part: PART })).toEqual({
      t: ControlType.Text,
      id: 'a',
      text: 'hi',
      replyTo: 'p.x',
      part: PART,
    });
    expect(parse({ t: ControlType.Location, id: 'l', lat: 1, lng: 2, replyTo: 'x', part: PART })).toMatchObject({
      replyTo: 'x',
      part: PART,
    });
    expect(parse({
      t: ControlType.FileOffer,
      id: 'f',
      name: 'a.txt',
      size: 3,
      mime: 'text/plain',
      replyTo: 'x',
      part: PART,
    })).toMatchObject({ replyTo: 'x', part: PART });
  });

  it('alone, or wrong, is dropped and the message stays', () => {
    expect(parse({ t: ControlType.Text, id: 'a', text: 'hi', part: PART })).toEqual({
      t: ControlType.Text,
      id: 'a',
      text: 'hi',
    });
    expect(parse({ t: ControlType.Text, id: 'a', text: 'hi', replyTo: 'a b', part: PART })).toEqual({
      t: ControlType.Text,
      id: 'a',
      text: 'hi',
    });
    expect(parse({ t: ControlType.Text, id: 'a', text: 'hi', replyTo: 'x', part: { text: '900', at: -1 } })).toEqual({
      t: ControlType.Text,
      id: 'a',
      text: 'hi',
      replyTo: 'x',
    });
  });
});

describe('fitting a part', () => {
  it('needs its words exactly at its place, and not all of the text', () => {
    expect(fitsPart(RENT, PART)).toBe(true);
    expect(fitsPart(RENT, { text: 'The rent', at: 0 })).toBe(true);
    expect(fitsPart(RENT, { text: 'included.', at: RENT.length - 9 })).toBe(true);
    expect(fitsPart(RENT, { ...PART, at: 13 })).toBe(false);
    expect(fitsPart(RENT, { text: 'nine hundred', at: 12 })).toBe(false);
    expect(fitsPart(RENT, { text: RENT, at: 0 })).toBe(false);
    expect(fitsPart(RENT, { text: '.', at: RENT.length })).toBe(false);
    expect(fitsPart(undefined, PART)).toBe(false);
  });

  it('the words chosen lose the spaces and new lines at their ends', () => {
    expect(trimPart(RENT, 11, 24)).toEqual(PART);
    expect(trimPart('one\n\n two ', 3, 11)).toEqual({ text: 'two', at: 6 });
    expect(trimPart(RENT, 0, RENT.length)).toEqual({ text: RENT, at: 0 });
    expect(trimPart('a   b', 1, 4)).toBeNull();
  });
});

describe('a part in a chat', () => {
  const rent = peerTextReceived({ key: K, id: 'p.q', text: RENT });

  it('stays when its words are there, on both kinds of message with words', () => {
    let state = run(empty(), rent, messageQueued({ key: K, id: 'r', text: 'Too much', replyTo: 'p.q', part: PART }));

    expect(byId(state, 'r')).toMatchObject({ replyTo: 'p.q', part: PART });
    expect(byId(state, 'p.q')).toMatchObject({ replies: ['r'] });

    state = run(state, fileAdded({
      key: K,
      file: {
        id: 'p.f',
        from: MessageAuthor.Peer,
        name: 'plan.pdf',
        size: 3,
        mime: 'application/pdf',
        url: null,
        transferred: 0,
        status: FileStatus.Transferring,
        at: NOW,
        caption: 'The plan for Friday',
      },
    }), messageQueued({ key: K, id: 's', text: 'Fine', replyTo: 'p.f', part: { text: 'Friday', at: 13 } }));
    expect(byId(state, 's')).toMatchObject({ replyTo: 'p.f', part: { text: 'Friday', at: 13 } });
  });

  it('that doesn\'t fit, or is all of it, makes a reply to the whole message', () => {
    const state = run(
      empty(),
      rent,
      peerTextReceived({ key: K, id: 'p.a', text: 'a', replyTo: 'p.q', part: { text: '900 a month', at: 13 } }),
      peerTextReceived({ key: K, id: 'p.b', text: 'b', replyTo: 'p.q', part: { text: 'nine hundred', at: 12 } }),
      peerTextReceived({ key: K, id: 'p.c', text: 'c', replyTo: 'p.q', part: { text: RENT, at: 0 } }),
    );

    ['p.a', 'p.b', 'p.c'].forEach((id) => {
      expect(byId(state, id)).toMatchObject({ replyTo: 'p.q' });
      expect(byId(state, id)).not.toHaveProperty('part');
    });
  });

  it('of a message without words, or of one that isn\'t there, is dropped', () => {
    const state = run(
      empty(),
      locationAdded({
        key: K,
        message: { kind: MessageKind.Location, id: 'l', from: MessageAuthor.Me, lat: 1, lng: 2, at: NOW },
      }),
      peerTextReceived({ key: K, id: 'p.a', text: 'a', replyTo: 'l', part: { text: 'x', at: 0 } }),
      peerTextReceived({ key: K, id: 'p.b', text: 'b', replyTo: 'gone', part: PART }),
    );

    expect(byId(state, 'p.a')).toMatchObject({ replyTo: 'l' });
    expect(byId(state, 'p.a')).not.toHaveProperty('part');
    expect(byId(state, 'p.b')).not.toHaveProperty('replyTo');
    expect(byId(state, 'p.b')).not.toHaveProperty('part');
  });

  it('goes with the message answered when that is deleted', () => {
    const state = run(
      empty(),
      rent,
      messageQueued({ key: K, id: 'r', text: 'Too much', replyTo: 'p.q', part: PART }),
      messageDeleted({ key: K, id: 'p.q' }),
    );

    expect(byId(state, 'r')).not.toHaveProperty('replyTo');
    expect(byId(state, 'r')).not.toHaveProperty('part');
  });
});

describe('a part sent and saved', () => {
  it('travels with the id in the other side\'s terms', () => {
    expect(replyField({ replyTo: 'p.q', part: PART })).toEqual({ replyTo: 'q', part: PART });
    expect(replyField({ replyTo: 'r' })).toEqual({ replyTo: 'p.r' });
    expect(replyField({ part: PART })).toEqual({});
    expect(answerOf({ part: PART })).toEqual({});
    expect(answerOf({ replyTo: 'x', part: undefined })).toEqual({ replyTo: 'x' });
  });

  it('a backup keeps good parts and drops messages with bad ones', () => {
    const kept = validMessages([
      { kind: MessageKind.Text, id: 'a', from: 'me', text: 'x', replyTo: 'b', part: PART },
      { kind: MessageKind.Text, id: 'b', from: 'peer', text: RENT, replies: ['a'] },
      { kind: MessageKind.Text, id: 'c', from: 'me', text: 'x', part: PART },
      { kind: MessageKind.Text, id: 'd', from: 'me', text: 'x', replyTo: 'b', part: { text: '', at: 0 } },
      { kind: MessageKind.Text, id: 'e', from: 'me', text: 'x', replyTo: 'b', part: 'words' },
    ]);

    expect(kept.map(message => message.id)).toEqual(['a', 'b']);
  });
});
