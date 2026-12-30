import { describe, expect, it } from 'vitest';
import { Shelf } from '../../src/core/chat/Shelf.ts';
import { type Message, MessageAuthor, MessageKind, NoteType } from '../../src/core/chat/types.ts';
import { nearestOf } from '../../src/core/search/nearestOf.ts';
import { SearchScope } from '../../src/core/search/SearchScope.ts';
import { packSpeech } from '../../src/core/speech/packSpeech.ts';
import { SpeechState } from '../../src/core/speech/SpeechState.ts';
import { toSpeech } from '../../src/core/speech/toSpeech.ts';
import type { Speech, SpeechRow } from '../../src/core/speech/types.ts';
import {
  type Change,
  ChangeType,
  type Engine,
  type MessageRow,
  type SpeechCount,
} from '../../src/core/storage/engineTypes.ts';
import { SqliteOp } from '../../src/core/storage/sqliteTypes.ts';
import { createStore } from './harness/createStore.ts';

const KEY = '7'.repeat(64);

const say = (text: string, language = 'en'): Speech => toSpeech(
  language,
  text.split(' ').map((word, i) => ({ text: word, start: i, end: i + 0.5 })),
);

const written = (speech: Speech): SpeechRow => (
  { state: SpeechState.Written, language: speech.language, data: packSpeech(speech) }
);

const noteRow = (id: string, n: number, type = NoteType.Voice, caption?: string): MessageRow => {
  const at = 1_700_000_000_000 + n;
  const message = {
    kind: MessageKind.File,
    id,
    from: MessageAuthor.Me,
    at,
    name: 'v.webm',
    mime: 'audio/webm',
    size: 5,
    status: 2,
    note: { type, duration: 9_000 },
    ...(caption === undefined ? {} : { caption }),
  };

  return { id, pos: n, at, shelves: 1 << Shelf.Voice, data: JSON.stringify(message) };
};

const put = (chat: string, ...rows: MessageRow[]): Change => ({ type: ChangeType.PutMessages, chat, rows });

const attach = (chat: string, message: string, blob: string): Change => (
  { type: ChangeType.Attach, attachment: { chat, message, blob } }
);

const speak = (blob: string, speech: SpeechRow): Change => ({ type: ChangeType.PutSpeech, blob, speech });

const signal = () => new AbortController().signal;

describe('what is said in the files', () => {
  it('is found as it is, whatever changed in whatever order', async () => {
    let last = 11;

    const roll = (sides: number) => {
      last = (Math.imul(last, 1_664_525) + 1_013_904_223) >>> 0;

      return Math.floor(last / 2 ** 32 * sides);
    };

    const { write, search } = await createStore(KEY);
    const words = 'tea coffee milk water juice'.split(' ');

    const some = () => Array.from({ length: 1 + roll(4) }, () => words[roll(words.length)]).join(' ');

    const chats = ['anna', 'boris'];
    // As it should be: the messages, which content each has, and what is said in those.
    const rows = new Map<string, { chat: string; row: MessageRow }>();
    const ties = new Map<string, string>();
    const texts = new Map<string, SpeechRow>();
    const speeches = new Map<string, Speech>();
    let n = 0;

    const change = (): Change => {
      const chat = chats[roll(2)];
      const id = `m${roll(12)}`;
      const key = `${chat} ${id}`;
      const blob = `b${roll(6)}`;

      switch (roll(10)) {
        case 0:
        case 1: {
          n += 1;

          const row = noteRow(id, n, NoteType.Voice, roll(2) ? some() : undefined);

          rows.set(key, { chat, row });

          return put(chat, row);
        }
        case 2:
          // What it is tied to stays, until that is taken away too (see detachFiles).
          rows.delete(key);

          return { type: ChangeType.DeleteMessages, chat, ids: [id] };
        case 3:
        case 4:
          ties.set(key, blob);

          return attach(chat, id, blob);
        case 5:
          ties.delete(key);

          return { type: ChangeType.Detach, chat, message: id };
        case 6:
        case 7: {
          const speech = say(some());
          const row = roll(5) ? written(speech) : { state: SpeechState.Removed, language: '', data: '' };

          texts.set(blob, row);
          speeches.set(blob, speech);

          return speak(blob, row);
        }
        case 8: {
          const from = `b${roll(6)}`;
          const row = texts.get(from);

          if (row && !texts.has(blob)) {
            texts.set(blob, row);
            speeches.set(blob, speeches.get(from) as Speech);
          }

          return { type: ChangeType.CopySpeech, from, to: blob };
        }
        default:
          if (!roll(8)) {
            [...rows].filter(([, { chat: one }]) => one === chat).forEach(([one]) => rows.delete(one));
            [...ties.keys()].filter(one => one.startsWith(chat)).forEach(one => ties.delete(one));

            return { type: ChangeType.DeleteChat, chat };
          }

          texts.delete(blob);

          return { type: ChangeType.DeleteBlob, id: blob };
      }
    };

    for (let round = 0; round < 250; round += 1) {
      await write(...Array.from({ length: 1 + roll(6) }, change));

      const messages = [...rows].map(([key, { chat, row }]) => {
        const blob = ties.get(key) ?? '';
        const speech = texts.get(blob)?.state === SpeechState.Written ? speeches.get(blob) : undefined;

        return { chat, message: { ...JSON.parse(row.data) as Message, speech } as Message };
      }).toSorted((a, b) => b.message.at - a.message.at);

      for (const typed of ['tea', 'co mi']) {
        for (const scope of [SearchScope.All, SearchScope.Text, SearchScope.Voice]) {
          const wanted = await nearestOf(messages, typed, scope, 50, signal());

          expect(await search(typed, 50, scope), `round ${round}: "${typed}" in ${SearchScope[scope]}`)
            .toEqual(JSON.parse(JSON.stringify(wanted)));
        }
      }
    }
  });
});

describe('what is still to be written out', () => {
  it('is what nothing is known of, or whose language is here now, the newest first', async () => {
    const { write, start } = await createStore(KEY);

    const unwritten = async (languages: string[], videos = true, before: number | null = null, limit = 50) => (
      await start({ op: SqliteOp.Unwritten, languages, videos, before, limit }).over() as Awaited<
        ReturnType<Engine['unwritten']>
      >);

    const ids = async (...args: Parameters<typeof unwritten>) => (await unwritten(...args)).map(({ id }) => id);

    await write(
      put('anna', noteRow('new', 9), noteRow('circle', 8, NoteType.Video), noteRow('done', 7), noteRow('gone', 6)),
      put('boris', noteRow('azeri', 5), noteRow('broken', 4), noteRow('old', 3), noteRow('elsewhere', 2)),
      ...['new', 'circle', 'done', 'gone'].map(id => attach('anna', id, `c-${id}`)),
      ...['azeri', 'broken', 'old'].map(id => attach('boris', id, `c-${id}`)),
      speak('c-done', written(say('tea'))),
      speak('c-gone', { state: SpeechState.Removed, language: '', data: '' }),
      speak('c-azeri', { state: SpeechState.Missing, language: 'az', data: '' }),
      speak('c-broken', { state: SpeechState.Failed, language: '', data: '' }),
    );
    // "elsewhere": its sound isn't on this device.
    expect(await ids([])).toEqual(['new', 'circle', 'old']);
    expect(await ids(['ru'], false)).toEqual(['new', 'old']);
    expect(await ids(['ru', 'az'])).toEqual(['new', 'circle', 'azeri', 'old']);

    // A page at a time.
    const [first, second] = await unwritten(['az'], true, null, 2);

    expect([first.id, second.id]).toEqual(['new', 'circle']);
    expect(await ids(['az'], true, second.num, 2)).toEqual(['azeri', 'old']);

    const counts = await start({ op: SqliteOp.SpeechCounts }).over() as SpeechCount[];

    expect(counts.map(({ state, language, video, count }) => (
      `${state === null ? 'nothing' : SpeechState[state]} ${language} ${video} ${count}`)).toSorted()).toEqual([
      'Failed  false 1',
      'Missing az false 1',
      'Removed  false 1',
      'Written en false 1',
      'nothing  false 2',
      'nothing  true 1',
    ]);

    const languages = (chat: string | null) => start({ op: SqliteOp.SpeechLanguages, chat }).over();

    expect(await languages(null)).toEqual({ en: 1 });
    expect(await languages('boris')).toEqual({});
    await write({ type: ChangeType.ClearSpeech });
    expect(await ids([])).toEqual(['new', 'circle', 'done', 'gone', 'azeri', 'broken', 'old']);
  });
});
