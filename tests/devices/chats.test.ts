import { describe, expect, it } from 'vitest';
import { type LocationMessage, MessageKind, type TextMessage } from '../../src/core/chat/types.ts';
import { type ControlMessage, ControlType, type KeptSignal } from '../../src/core/webrtc/types.ts';
import { SessionStatus } from '../../src/store/sessions/types.ts';
import { Fault } from './harness/createNetwork.ts';
import { createPair, found, isAck, isBatchWith, MINUTE, type Pair, type Side } from './harness/createPair.ts';
import { stillWaits } from './harness/stillWaits.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';
import { Permission } from '../../src/core/privacy/types.ts';

const last = (side: Side) => side.messages(side.chat).at(-1)?.id ?? '';

const write = (side: Side, words: string) => {
  side.do(app => app.sendMessage(side.chat, words));

  return last(side);
};

const texts = (side: Side) => side.messages(side.chat)
  .flatMap(message => (message.kind === MessageKind.Text ? [message.text] : []));

const quiet = ({ anna, boris }: Pair) => !stillWaits(anna) && !stillWaits(boris);

const settled = (pair: Pair) => pair.eventually('nothing waits', () => quiet(pair));

// Every batch that arrives from `from` from now on.
const batchesFrom = ({ network }: Pair, from: Side) => {
  const batches: KeptSignal[][] = [];

  network.watch((device, data, label) => {
    if (device === from.name && label === 'control') {
      const message = JSON.parse(data as string) as ControlMessage;

      if (message.t === ControlType.Batch) {
        batches.push(message.items);
      }
    }

    return null;
  });

  return batches;
};

describe('what waited', () => {
  it('goes together, in the order it was written, in one batch with one answer', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const theirs = write(boris, 'Before');
    const ours = write(anna, 'Ours');

    await settled(pair);
    anna.goOffline();
    await pair.clock.pass(MINUTE);
    write(anna, 'First');
    anna.do(app => app.reactToMessage(anna.chat, `p.${theirs}`, '👍'));
    await anna.finish(app => app.editMessage(anna.chat, ours, 'Ours, edited'));
    write(anna, 'Second');
    anna.do(app => app.pinMessage(anna.chat, ours, true));

    const batches = batchesFrom(pair, anna);

    anna.goOnline();
    await pair.connect();
    await settled(pair);
    expect(batches).toHaveLength(1);
    expect(batches[0]).toHaveLength(5);
    expect(texts(boris)).toEqual(expect.arrayContaining(['Ours, edited', 'First', 'Second']));
    expect(texts(boris).indexOf('First')).toBeLessThan(texts(boris).indexOf('Second'));
  });

  it('is made once when the answer was lost, also after both apps closed', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    pair.breakAt(boris, isAck, Fault.Before);
    write(anna, 'Once');
    await pair.eventually('it broke', () => !pair.isConnected());
    await pair.clock.pass(500);
    anna.close();
    boris.close();
    await anna.open();
    await boris.open();
    await pair.connect();
    await settled(pair);
    expect(texts(boris)).toEqual(['Once']);
    expect(texts(anna)).toEqual(['Once']);
  });

  it('goes on over the same connection when its path is lost, also when that happens again soon', async () => {
    const pair = await createPair();
    const { anna, boris, clock } = pair;

    const attempts = () => [anna, boris].flatMap(({ state, chat }) => state.sessions.log[chat] ?? [])
      .filter(line => /starting over|new attempt|asking to connect/.test(line)).length;

    const before = attempts();

    // The second search is still going on when the first one's time (15 seconds) would have been up.
    for (const [words, away] of [['After the first', 6_000], ['After the second', 14_000]] as const) {
      anna.goOffline();
      await clock.pass(away);
      anna.goOnline();
      write(anna, words);
      await pair.eventually('they got it', () => texts(boris).includes(words) && quiet(pair), 14_000);
      await clock.pass(1_000);
    }

    await clock.pass(MINUTE);
    expect(pair.isConnected()).toBe(true);
    expect(attempts()).toBe(before);
  });

  it('goes to someone who was away once they open the app or minutes later, whichever chat is open', async () => {
    const pair = await createPair();
    const { anna, boris, clock } = pair;

    anna.do(app => app.selectConversation(null));
    boris.do(app => app.selectConversation(null));
    boris.close();
    await clock.pass(MINUTE);
    write(anna, 'No relay keeps a note');
    await clock.pass(37 * MINUTE);
    await boris.open();
    await pair.eventually('they got it with the next try', () => quiet(pair), 4 * MINUTE + 5_000);
    expect(texts(boris)).toEqual(['No relay keeps a note']);

    pair.network.keepNotes(5 * MINUTE);
    boris.close();
    await clock.pass(MINUTE);
    write(anna, 'The relays keep them');

    // Whatever the time since the last try: before our wait for their answer ends, and long after.
    for (const wait of [7 * MINUTE + 10_000, 11 * MINUTE + 50_000, 21 * MINUTE + 130_000]) {
      await clock.pass(wait);
      await boris.open();
      await pair.eventually(`they got it at once after ${wait} ms`, () => quiet(pair), 10_000);
      boris.close();
      await clock.pass(MINUTE);
      write(anna, `After ${wait}`);
    }
  });

  it('edits are made in turn, whatever of them arrived before', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const id = write(anna, 'one two three');

    await settled(pair);
    // The first is made there, but its answer is lost.
    pair.breakAt(boris, isAck, Fault.Before);
    await anna.finish(app => app.editMessage(anna.chat, id, 'one 2 three'));
    await pair.eventually('it broke', () => !pair.isConnected());
    anna.goOffline();
    await anna.finish(app => app.editMessage(anna.chat, id, 'one 2 3'));
    await anna.finish(app => app.editMessage(anna.chat, id, '1 2 3'));
    anna.goOnline();
    await pair.connect();
    await settled(pair);
    expect(found(boris, anna, id)).toMatchObject({ text: '1 2 3', edited: 3 });
    expect(found(anna, anna, id)).toMatchObject({ text: '1 2 3', edited: 3 });
  });

  it('left just before the app closed: an edit of it goes too, as they may have it', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    anna.goOffline();
    await pair.clock.pass(MINUTE);

    const id = write(anna, 'Written offline');

    // It comes, but the app closes before it hears so.
    pair.breakAt(boris, isAck, Fault.Before);
    anna.goOnline();
    await pair.eventually('it came', () => texts(boris).includes('Written offline'));
    await anna.reload();
    await anna.finish(app => app.editMessage(anna.chat, id, 'Edited'));
    await pair.connect();
    await settled(pair);
    expect(texts(boris)).toEqual(['Edited']);
  });

  it('a message deleted before it left never comes; deleted for everyone after, it goes there too', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    anna.goOffline();
    await pair.clock.pass(MINUTE);

    const never = write(anna, 'Never sent');
    const kept = write(anna, 'Sent');

    await anna.finish(app => app.deleteMessage(anna.chat, never));
    anna.goOnline();
    await pair.connect();
    await settled(pair);
    expect(texts(boris)).toEqual(['Sent']);
    await anna.finish(app => app.deleteMessage(anna.chat, kept, true));
    await pair.eventually('gone there', () => texts(boris).length === 0);
  });

  it('a message they deleted for themselves doesn\'t come back with a copy', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    pair.breakAt(boris, isAck, Fault.Before);

    const id = write(anna, 'Unwanted');

    await pair.eventually('it came', () => texts(boris).length === 1);
    await boris.finish(app => app.deleteMessage(boris.chat, `p.${id}`));
    await pair.eventually('connected again', pair.isConnected);
    await settled(pair);
    expect(texts(boris)).toEqual([]);
    expect(texts(anna)).toEqual(['Unwanted']);

    // What was kept to know a copy by goes too, after a while.
    await pair.clock.pass(5 * MINUTE);
    expect(boris.messages(boris.chat)).toEqual([]);
  });
});

describe('Delete chat', () => {
  it('for ourselves tells them nothing, and the next message brings it back', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    write(anna, 'Ours');
    write(boris, 'Theirs');
    await settled(pair);
    anna.do(app => app.removeChat(anna.chat));
    await pair.clock.pass(MINUTE);
    expect(anna.messages(anna.chat)).toEqual([]);
    expect(texts(boris)).toHaveLength(2);
    write(boris, 'Again');
    await pair.eventually('back', () => texts(anna).length === 1);
    await anna.reload();
    expect(texts(anna)).toEqual(['Again']);
  });

  it('for everyone, asked while they are away, deletes only what was before it', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    write(anna, 'Ours');
    write(boris, 'Theirs');
    await settled(pair);
    await pair.clock.pass(1_000);
    boris.close();
    await pair.clock.pass(MINUTE);
    anna.do(app => app.deleteChatForEveryone(anna.chat));
    write(anna, 'A new start');
    await pair.clock.pass(MINUTE);
    await anna.reload();
    // Its answer is lost, so it comes twice.
    pair.breakAt(boris, isAck, Fault.Before);
    await boris.open();
    await pair.connect(boris);
    await settled(pair);
    expect(texts(boris)).toEqual(['A new start']);
    expect(texts(anna)).toEqual(['A new start']);
  });
});

describe('a blocked contact', () => {
  it('gets and sends nothing; once unblocked, both sides\' messages come', async () => {
    const pair = await createPair();
    const { anna, boris, network } = pair;
    const id = write(boris, 'Before');

    await settled(pair);
    anna.do(app => app.blockContact(anna.chat));

    let heard = 0;

    await pair.clock.pass(1_000);
    network.watch(() => {
      heard += 1;

      return null;
    });
    write(boris, 'While blocked');
    // Read while blocked: told only later.
    anna.do(app => app.seeMessages(anna.chat, `p.${id}`));
    await pair.clock.pass(30 * MINUTE);
    await boris.reload();
    boris.do(app => app.selectConversation(boris.chat));
    await pair.clock.pass(5 * MINUTE);
    expect(heard).toBe(0);
    expect(texts(anna)).toEqual(['Before']);
    expect(boris.state.sessions.status[boris.chat]).not.toBe(SessionStatus.Connected);
    network.watch(null);
    await anna.finish(app => app.unblockContact(anna.chat));
    await pair.connect();
    await settled(pair);
    expect(texts(anna)).toEqual(['Before', 'While blocked']);
    expect((found(boris, boris, id) as TextMessage).seen).toBe(true);
  });

  it('is still told of the chat deleted for everyone, and of nothing else', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    write(anna, 'Ours');
    write(boris, 'Theirs');
    await settled(pair);
    boris.close();
    await pair.clock.pass(MINUTE);
    anna.do(app => app.deleteChatForEveryone(anna.chat, true));
    await pair.clock.pass(MINUTE);
    await anna.reload();

    const batches = batchesFrom(pair, anna);

    await boris.open();
    write(boris, 'Not heard');
    await pair.eventually('told', () => !texts(boris).includes('Ours')
      && !anna.state.contacts.list[0].clearChat);
    await pair.clock.pass(5 * MINUTE);
    expect(batches.flat().map(({ t }) => t)).toEqual([ControlType.ChatDelete]);
    expect(anna.messages(anna.chat)).toEqual([]);
    expect(pair.isConnected()).toBe(false);
  });
});

describe('a live location', () => {
  const PLACE = { lat: 40, lng: 50, accuracy: 10 };

  const place = (side: Side, from: Side, id: string) => found(side, from, id) as LocationMessage | undefined;

  const share = async (pair: Pair, duration: number | null) => {
    const { anna, boris } = pair;

    anna.do(app => app.startLiveLocation(anna.chat, PLACE, duration));

    const id = last(anna);

    await pair.eventually('it started', () => place(boris, anna, id) !== undefined && !place(anna, anna, id)?.pending);

    return id;
  };

  it('moves with us, ends by itself while they are away, and its stop isn\'t sent any more', async () => {
    const pair = await createPair();
    const { anna, boris, clock } = pair;
    const id = await share(pair, 15 * MINUTE);

    await clock.pass(MINUTE);
    anna.move(40.01, 50.01);
    await pair.eventually('moved', () => place(boris, anna, id)?.lat === 40.01);
    boris.close();
    await clock.pass(MINUTE);
    anna.do(app => app.stopLiveLocation(anna.chat, id));
    expect(stillWaits(anna)).toBe(true);
    await clock.pass(20 * MINUTE);
    expect(stillWaits(anna)).toBe(false);
    await boris.open();
    await pair.connect(boris);
    await clock.pass(MINUTE);
    expect(place(boris, anna, id)?.liveUntil).toBeLessThan(pair.world.time());
  });

  it('deleted here while it runs still stops there, also when they come much later', async () => {
    const pair = await createPair();
    const { anna, boris, clock } = pair;
    const id = await share(pair, 60 * MINUTE);

    boris.goOffline();
    await clock.pass(MINUTE);
    await anna.finish(app => app.deleteMessage(anna.chat, id));
    await clock.pass(MINUTE);
    await anna.reload();
    await clock.pass(5 * MINUTE);
    boris.goOnline();
    await pair.connect();
    await settled(pair);
    expect(place(boris, anna, id)?.liveUntil).toBeLessThanOrEqual(pair.world.time());
    expect(anna.messages(anna.chat)).toEqual([]);
  });

  it('stops there when we delete its chat', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const id = await share(pair, 60 * MINUTE);

    anna.do(app => app.removeChat(anna.chat));
    await pair.eventually('it stopped', () => (place(boris, anna, id)?.liveUntil ?? 0) <= pair.world.time());
    await settled(pair);
    expect(anna.messages(anna.chat)).toEqual([]);
  });

  it('shared until stopped ends with our app, and they hear it', async () => {
    const pair = await createPair();
    const { anna, boris, clock } = pair;
    const id = await share(pair, null);

    await clock.pass(MINUTE);
    await anna.reload();
    await pair.connect();
    await settled(pair);
    expect(place(boris, anna, id)?.liveUntil).toBeLessThanOrEqual(pair.world.time());
  });
});

describe('read marks', () => {
  it('alone never make the app connect, and go with the next connection', async () => {
    const pair = await createPair();
    const { anna, boris, clock } = pair;
    const id = write(boris, 'Read me');

    await settled(pair);
    // The open chat connects by itself.
    anna.do(app => app.selectConversation(null));
    anna.goOffline();
    await clock.pass(MINUTE);
    anna.do(app => app.seeMessages(anna.chat, `p.${id}`));
    boris.close();
    await clock.pass(MINUTE);
    await boris.open();
    anna.goOnline();
    await clock.pass(10 * MINUTE);
    await anna.reload();
    await clock.pass(10 * MINUTE);
    expect(anna.state.sessions.log[anna.chat] ?? []).toEqual([]);
    write(boris, 'Another');
    await pair.eventually('told', () => Boolean((found(boris, boris, id) as TextMessage).seen));
  });

  it('are kept here too, also when the app closes right after telling them', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const id = write(boris, 'Read it');

    await settled(pair);
    anna.do(app => app.seeMessages(anna.chat, `p.${id}`));
    await pair.eventually('they know', () => Boolean((found(boris, boris, id) as TextMessage).seen));
    await anna.reload();
    expect(chatOf(anna.state.chat, anna.chat).unread).toEqual({});
  });

  it('are never told for what was read while telling was off', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    anna.do(app => app.setEveryoneMay(Permission.ReadMarks, false));

    const secret = write(boris, 'Read quietly');

    await settled(pair);
    anna.do(app => app.seeMessages(anna.chat, `p.${secret}`));
    anna.do(app => app.setEveryoneMay(Permission.ReadMarks, true));

    const open = write(boris, 'Read openly');

    await settled(pair);
    anna.do(app => app.seeMessages(anna.chat, `p.${open}`));
    await pair.eventually('told', () => Boolean((found(boris, boris, open) as TextMessage).seen));
    await anna.reload();
    await pair.connect();
    await settled(pair);
    expect((found(boris, boris, secret) as TextMessage).seen).toBeUndefined();
  });

  it('go to one contact as chosen for them, whatever everyone else is told', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;

    const readsNext = async (words: string) => {
      const id = write(boris, words);

      await settled(pair);
      anna.do(app => app.seeMessages(anna.chat, `p.${id}`));

      return () => Boolean((found(boris, boris, id) as TextMessage).seen);
    };

    // All but Boris.
    anna.do(app => app.setExceptions(Permission.ReadMarks, [anna.chat]));

    const secret = await readsNext('Read quietly');

    // Nobody: an exception to the other choice isn't one to this.
    anna.do(app => app.setEveryoneMay(Permission.ReadMarks, false));

    const secret2 = await readsNext('Read quietly too');

    // Nobody but Boris.
    anna.do(app => app.setExceptions(Permission.ReadMarks, [anna.chat]));
    await pair.eventually('told', await readsNext('Read openly'));
    await anna.reload();
    await pair.connect();
    await pair.eventually('still told', await readsNext('Read openly too'));
    expect([secret(), secret2()]).toEqual([false, false]);
  });
});

describe('both at once', () => {
  it('delete, answer, edit and pin the same messages, and end the same', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const ours = write(anna, 'Anna\'s words');
    const theirs = write(boris, 'Boris\'s words');

    await settled(pair);
    // Neither hears the other.
    anna.goOffline();
    boris.goOffline();
    boris.do(app => app.replyStarted({ key: boris.chat, id: `p.${ours}`, part: { text: 'words', at: 7 } }));

    const answer = write(boris, 'An answer');

    boris.do(app => app.pinMessage(boris.chat, `p.${ours}`, true));
    await anna.finish(app => app.editMessage(anna.chat, ours, 'Anna\'s own words'));
    anna.do(app => app.reactToMessage(anna.chat, `p.${theirs}`, '👍'));
    await boris.finish(app => app.deleteMessage(boris.chat, theirs, true));
    anna.goOnline();
    boris.goOnline();
    await pair.connect();
    await settled(pair);

    for (const side of [anna, boris]) {
      expect(texts(side)).toEqual(['Anna\'s own words', 'An answer']);
      // The place of the words moved with the edit where it could; the quote always shows them.
      expect(found(side, boris, answer)).toMatchObject({ part: { text: 'words' } });
      expect(chatOf(side.state.chat, side.chat).pins.shared).toHaveLength(1);
    }
  });

  it('a change of ours made while the last one is on its way still goes', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const theirs = write(boris, 'React to me');

    await settled(pair);
    anna.do(app => app.reactToMessage(anna.chat, `p.${theirs}`, '👍'));
    // Its answer is on the way when we change it, and the connection breaks before the new one arrives.
    await pair.clock.pass(40);
    pair.breakAt(anna, isBatchWith(ControlType.React), Fault.Before);
    anna.do(app => app.reactToMessage(anna.chat, `p.${theirs}`, '🎉'));
    await pair.eventually('the new one', () => (found(boris, boris, theirs) as TextMessage).reactions?.theirs === '🎉');
    await settled(pair);
  });
});
