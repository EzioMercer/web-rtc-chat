import { afterEach, describe, expect, it } from 'vitest';
import { copyText } from '../../src/core/chat/copyText.ts';
import {
  type FileMessage,
  FileStatus,
  type Message,
  MessageAuthor,
  MessageKind,
  NoteType,
} from '../../src/core/chat/types.ts';
import { makeFormat } from '../../src/core/format/makeFormat.ts';
import { stampWithZone } from '../../src/core/format/stampWithZone.ts';
import { translate } from '../../src/core/i18n/translate.ts';
import type { TextKey, TextRef, TextValues, Translate } from '../../src/core/i18n/types.ts';
import { DEFAULT_SETTINGS } from '../../src/core/settings/config.ts';
import { pickEnded, pickStarted, pickToggled, uiReducer } from '../../src/store/ui/uiSlice.ts';

const zone = process.env.TZ;

afterEach(() => {
  process.env.TZ = zone;
});

const format = makeFormat('en', { ...DEFAULT_SETTINGS.formats });
const t = ((key: TextKey | TextRef, values?: TextValues) => (
  typeof key === 'string' ? translate('en', key, values, format) : translate('en', key.key, key.values, format)
)) as Translate;

// 2026-12-15 10:03 UTC.
const AT = Date.UTC(2026, 11, 15, 10, 3);

const text = (id: string, from: MessageAuthor, words: string, at = AT): Message => (
  { kind: MessageKind.Text, id, from, text: words, at }
);

const file = (extra: Partial<FileMessage>): FileMessage => ({
  kind: MessageKind.File,
  id: 'f',
  from: MessageAuthor.Peer,
  name: 'plan.pdf',
  size: 1_200_000,
  mime: 'application/pdf',
  url: null,
  transferred: 0,
  status: FileStatus.Done,
  at: AT,
  ...extra,
});

const names = { me: 'Anna', them: 'Bob Smith' };

describe('the time with its difference to UTC', () => {
  it('writes the local time and the offset, also behind UTC and by half hours', () => {
    process.env.TZ = 'Asia/Baku';
    expect(stampWithZone(AT)).toBe('2026-12-15 14:03 +04:00');
    process.env.TZ = 'UTC';
    expect(stampWithZone(AT)).toBe('2026-12-15 10:03 +00:00');
    process.env.TZ = 'America/New_York';
    expect(stampWithZone(AT)).toBe('2026-12-15 05:03 -05:00');
    process.env.TZ = 'Asia/Kolkata';
    expect(stampWithZone(AT)).toBe('2026-12-15 15:33 +05:30');
    process.env.TZ = 'America/St_Johns';
    expect(stampWithZone(AT)).toBe('2026-12-15 06:33 -03:30');
  });

  it('crosses midnight into the local day', () => {
    process.env.TZ = 'Pacific/Auckland';
    expect(stampWithZone(Date.UTC(2026, 11, 15, 20, 0))).toBe('2026-12-16 09:00 +13:00');
  });
});

describe('copied messages', () => {
  it('writes each one\'s time and who wrote it, then what it holds, an empty line between them', () => {
    process.env.TZ = 'Asia/Baku';

    expect(copyText([
      text('a', MessageAuthor.Me, 'Hello, are you coming?'),
      text('b', MessageAuthor.Peer, 'Yes,\nin 10 minutes', AT + 120_000),
    ], names, t, format)).toBe([
      '[2026-12-15 14:03 +04:00] Anna:',
      'Hello, are you coming?',
      '',
      '[2026-12-15 14:05 +04:00] Bob Smith:',
      'Yes,',
      'in 10 minutes',
    ].join('\n'));
  });

  it('writes files, photos, videos, voice and video messages and locations in brackets', () => {
    process.env.TZ = 'UTC';

    const lines = copyText([
      file({ caption: 'Here is the plan' }),
      file({ name: 'cat.jpg', mime: 'image/jpeg', size: 2048 }),
      file({ name: 'trip.mp4', mime: 'video/mp4', size: 2048 }),
      file({ name: 'voice.webm', mime: 'audio/webm', note: { type: NoteType.Voice, duration: 15_000 } }),
      file({ name: 'round.webm', mime: 'video/webm', note: { type: NoteType.Video, duration: 75_000 } }),
      { kind: MessageKind.Location, id: 'l', from: MessageAuthor.Me, lat: 40.4, lng: 49.8, at: AT },
      { kind: MessageKind.Location, id: 'm', from: MessageAuthor.Me, lat: 1, lng: 2, at: AT, liveUntil: AT + 1 },
    ] as Message[], names, t, format).split('\n\n').map(block => block.split('\n').slice(1).join('\n'));

    expect(lines).toEqual([
      `[File: plan.pdf, ${format.bytes(1_200_000)}]\nHere is the plan`,
      `[Photo: cat.jpg, ${format.bytes(2048)}]`,
      `[Video: trip.mp4, ${format.bytes(2048)}]`,
      '[Voice message, 0:15]',
      '[Video message, 1:15]',
      '[Location: https://www.google.com/maps/search/?api=1&query=40.400000,49.800000]',
      '[Live location: https://www.google.com/maps/search/?api=1&query=1.000000,2.000000]',
    ]);
  });

  it('leaves out the app\'s own notes and deleted messages\' markers', () => {
    process.env.TZ = 'UTC';

    expect(copyText([
      { ...text('n', MessageAuthor.System, ''), notice: { key: 'chat.blocked' } },
      { kind: MessageKind.Deleted, id: 'd', from: MessageAuthor.Peer, at: AT },
      text('a', MessageAuthor.Peer, 'Hi'),
    ] as Message[], names, t, format)).toBe('[2026-12-15 10:03 +00:00] Bob Smith:\nHi');
  });
});

describe('selecting messages', () => {
  it('ticks and unticks, ending with the last one, and only in one chat', () => {
    let state = uiReducer(undefined, pickStarted({ key: 'c', ids: ['a'] }));

    state = uiReducer(state, pickToggled({ key: 'c', id: 'b' }));
    expect(state.picking).toEqual({ key: 'c', ids: ['a', 'b'] });
    state = uiReducer(state, pickToggled({ key: 'c', id: 'a' }));
    expect(state.picking).toEqual({ key: 'c', ids: ['b'] });
    state = uiReducer(state, pickToggled({ key: 'other', id: 'x' }));
    expect(state.picking).toEqual({ key: 'other', ids: ['x'] });
    state = uiReducer(state, pickToggled({ key: 'other', id: 'x' }));
    expect(state.picking).toBeNull();
    state = uiReducer(uiReducer(state, pickStarted({ key: 'c', ids: ['a'] })), pickEnded());
    expect(state.picking).toBeNull();
  });
});
