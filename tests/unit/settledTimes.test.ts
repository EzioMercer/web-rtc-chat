import { describe, expect, it } from 'vitest';
import { keptInOrder } from '../../src/core/chat/keptInOrder.ts';
import { settledTimes, type WorldClock } from '../../src/core/chat/settledTimes.ts';
import { type ChatState, type Message, MessageAuthor, MessageKind } from '../../src/core/chat/types.ts';
import type { Unsure } from '../../src/core/time/types.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';
import { newChat } from '../../src/core/chat/newChat.ts';

const DAY = 24 * 60 * 60_000;
const MON = Date.UTC(2026, 11, 7, 12);
const TUE = MON + DAY;
const FRI = MON + 4 * DAY;

const text = (id: string, at: number, unsure?: Unsure): Message => ({
  kind: MessageKind.Text,
  id,
  from: MessageAuthor.Me,
  text: id,
  at,
  ...(unsure ? { unsure } : {}),
});

// Stamped on an earlier page load: only boxes can tell its time.
const before = (low?: number, at?: number): Unsure => ({
  page: 'old',
  tick: 5,
  ...(low ? { low } : {}),
  ...(at ? { at } : {}),
});

const clock = (extra: Partial<WorldClock> = {}): WorldClock => ({
  world: FRI,
  tick: 100_000,
  page: 'this',
  jumpTick: -Infinity,
  ...extra,
});

const settle = (list: Message[], gaps: string[] = [], world = clock()) => Object.fromEntries(
  settledTimes(list, gaps, world),
);

describe('keptInOrder', () => {
  it('keeps the most times already in order, the later ones when as many', () => {
    expect([...keptInOrder([1, 2, 3])].sort()).toEqual([0, 1, 2]);
    expect([...keptInOrder([1, 9, 2])].sort()).toEqual([0, 2]);
    expect([...keptInOrder([5, 1, 2, 3])].sort()).toEqual([1, 2, 3]);
    expect([...keptInOrder([3, 1])].sort()).toEqual([1]);
    expect([...keptInOrder([])]).toEqual([]);
  });
});

describe('settledTimes', () => {
  it('leaves messages whose time is known alone', () => {
    expect(settle([text('a', MON), text('b', TUE)])).toEqual({});
  });

  it('gives one stamped on this page, with no jump since, its exact time from the stopwatch', () => {
    // Stamped 60 s before the clock's tick, with a device clock a year ahead.
    const list = [text('a', MON), text('b', TUE + 365 * DAY, { page: 'this', tick: 40_000 })];

    expect(settle(list)).toEqual({ b: FRI - 60_000 });
  });

  it('boxes one stamped across a jump of the device clock', () => {
    const list = [text('a', MON), text('b', TUE + 365 * DAY, { page: 'this', tick: 40_000 })];

    expect(settle(list, [], clock({ jumpTick: 50_000 }))).toEqual({ b: FRI });
  });

  it('keeps a time inside the box: after the one above, before now', () => {
    expect(settle([text('a', MON), text('b', TUE, before())])).toEqual({ b: TUE });
    expect(settle([text('a', TUE), text('b', MON, before())])).toEqual({ b: TUE });
    expect(settle([text('a', MON), text('b', FRI + DAY, before())])).toEqual({ b: FRI });
  });

  it('never before the world\'s time known when it was stamped, nor after the message below it', () => {
    expect(settle([text('a', MON), text('b', MON + 1000, before(TUE))])).toEqual({ b: TUE });
    expect(settle([text('a', MON), text('b', FRI, before()), text('c', TUE)])).toEqual({ b: TUE });
  });

  it('puts a message written with the clock a year ahead back between its neighbours\' day', () => {
    const year = TUE + 365 * DAY;
    // c was stamped Tuesday, but moved up to the year-ahead one above it (see pushMessage).
    const list = [
      text('a', MON),
      text('b', TUE, before()),
      text('x', year, before()),
      text('c', year, before(0, TUE + 60_000)),
    ];

    expect(settle(list)).toEqual({ b: TUE, x: TUE, c: TUE + 60_000 });
  });

  it('a run with unloaded messages before it has nothing above', () => {
    const list = [text('a', FRI - 1000), text('b', MON, before())];

    expect(settle(list, ['b'])).toEqual({ b: MON });
  });

  it('the times it gives only go forward', () => {
    const list = [text('a', MON), ...[5, 3, 4, 1, 2].map(n => text(`m${n}`, MON + n * 1000, before()))];
    const times = Object.values(settle(list));

    expect(times).toEqual([...times].sort((x, y) => x - y));
  });
});

describe('in the chat', async () => {
  const { chatReducer, timesSettled } = await import('../../src/store/chat/chatSlice.ts');
  const { pushMessage } = await import('../../src/store/chat/pushMessage.ts');
  const { needsCare } = await import('../../src/core/chat/needsCare.ts');

  it('one stamped without the world\'s time waits for it, and takes it with what was stamped with it', () => {
    const state: ChatState = { c: newChat() };

    pushMessage(state.c, text('a', MON));
    pushMessage(state.c, {
      kind: MessageKind.Location,
      id: 'l',
      from: MessageAuthor.Me,
      lat: 1,
      lng: 2,
      at: TUE + 365 * DAY,
      liveUntil: TUE + 365 * DAY + 60_000,
      unsure: before(),
    });
    // Stamped earlier than the one above it: it moves up, keeping the time it was stamped with.
    pushMessage(state.c, text('b', TUE, before()));
    expect(chatOf(state, 'c').messages.map(message => message.at)).toEqual([MON, TUE + 365 * DAY, TUE + 365 * DAY]);
    expect(chatOf(state, 'c').messages[2].unsure?.at).toBe(TUE);
    expect(chatOf(state, 'c').waiting).toEqual(['l', 'b']);
    expect(needsCare(text('x', MON, before()), MON)).toBe(true);

    const after = chatReducer(state, timesSettled({ key: 'c', times: { l: TUE, b: TUE } }));

    expect(chatOf(after, 'c').messages[1]).toMatchObject({ at: TUE, liveUntil: TUE + 60_000 });
    expect(chatOf(after, 'c').messages[1]).not.toHaveProperty('unsure');
    // Its time known, and its end already past: nothing more waits.
    expect(chatOf(after, 'c').waiting).toEqual([]);
  });
});
