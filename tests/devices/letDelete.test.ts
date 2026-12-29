import { describe, expect, it } from 'vitest';
import { type LocationMessage, MessageKind, type TextMessage } from '../../src/core/chat/types.ts';
import { Permission } from '../../src/core/privacy/types.ts';
import { type ControlMessage, ControlType, type KeptSignal } from '../../src/core/webrtc/types.ts';
import { createPair, found, MINUTE, type Pair, type Side } from './harness/createPair.ts';
import { stillWaits } from './harness/stillWaits.ts';

// Letting contacts delete our messages from our device too (Permission.DeleteOurs): Anna is the one who deletes,
// Boris the one who lets her or not. That it gets there whatever breaks is in changes.test.ts.

const p = (id: string) => `p.${id}`;

const write = (side: Side, words: string) => {
  side.do(app => app.sendMessage(side.chat, words));

  return side.messages(side.chat).at(-1)?.id ?? '';
};

const settled = (pair: Pair) => (
  pair.eventually('nothing waits', () => !stillWaits(pair.anna) && !stillWaits(pair.boris))
);

const lets = ({ anna }: Pair) => anna.state.contacts.list[0].letsDelete;

const isThere = (side: Side, from: Side, id: string) => {
  const message = found(side, from, id);

  return message !== undefined && message.kind !== MessageKind.Deleted;
};

// Every delete for everyone that arrives from Anna from now on.
const deletesOf = ({ network, anna }: Pair) => {
  const deletes: KeptSignal[] = [];

  network.watch((device, data, label) => {
    const message = device === anna.name && label === 'control' ? JSON.parse(data as string) as ControlMessage : null;

    if (message?.t === ControlType.Batch) {
      deletes.push(...message.items.filter(({ t }) => t === ControlType.Delete));
    }

    return null;
  });

  return deletes;
};

const allowing = async () => {
  const pair = await createPair();

  pair.boris.do(app => app.setEveryoneMay(Permission.DeleteOurs, true));
  await pair.eventually('heard', () => lets(pair) === true);

  return pair;
};

describe('letting a contact delete our messages', () => {
  it('is off at first: theirs goes here only, and nothing is asked of them', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const id = write(boris, 'Mine');

    await settled(pair);
    expect(lets(pair)).toBeUndefined();

    const deletes = deletesOf(pair);

    await anna.finish(app => app.deleteMessage(anna.chat, p(id), true));
    await pair.clock.pass(MINUTE);
    expect(isThere(anna, boris, id)).toBe(false);
    expect(isThere(boris, boris, id)).toBe(true);
    expect(deletes).toEqual([]);
  });

  it('is heard at once, or when they connect next, and kept', async () => {
    const pair = await allowing();
    const { anna, boris } = pair;

    await anna.reload();
    expect(lets(pair)).toBe(true);
    await pair.connect();

    boris.goOffline();
    await pair.clock.pass(2 * MINUTE);
    boris.do(app => app.setEveryoneMay(Permission.DeleteOurs, false));
    await pair.clock.pass(MINUTE);
    expect(lets(pair)).toBe(true);
    boris.goOnline();
    await pair.connect(boris);
    await pair.eventually('heard', () => lets(pair) === undefined);
  });

  it('takes it from both, and what answers it becomes a normal message', async () => {
    const pair = await allowing();
    const { anna, boris } = pair;
    const id = write(boris, 'Mine');

    await settled(pair);
    boris.do(app => app.replyStarted({ key: boris.chat, id }));

    const answer = write(boris, 'My answer');

    await settled(pair);
    expect(found(boris, boris, answer)).toMatchObject({ replyTo: id });
    await anna.finish(app => app.deleteMessage(anna.chat, p(id), true));
    await pair.eventually('gone', () => !isThere(boris, boris, id));
    await settled(pair);
    expect(isThere(anna, boris, id)).toBe(false);

    for (const side of [anna, boris]) {
      expect((found(side, boris, answer) as TextMessage).replyTo).toBeUndefined();
    }

    // Nothing of it is left with the one who wrote it.
    expect(found(boris, boris, id)).toBeUndefined();
  });

  it('ends a live location of theirs, which then sends nothing more', async () => {
    const pair = await allowing();
    const { anna, boris } = pair;

    boris.do(app => app.startLiveLocation(boris.chat, { lat: 40.4, lng: 49.8, accuracy: 5 }, 60 * MINUTE));

    const id = boris.messages(boris.chat).at(-1)?.id ?? '';

    await pair.eventually('it is there', () => isThere(anna, boris, id)
      && !(found(boris, boris, id) as LocationMessage).pending);
    await anna.finish(app => app.deleteMessage(anna.chat, p(id), true));
    await pair.eventually('gone', () => !isThere(boris, boris, id));
    await settled(pair);

    const types: ControlType[] = [];

    pair.network.watch((device, data, label) => {
      if (device === boris.name && label === 'control') {
        types.push((JSON.parse(data as string) as ControlMessage).t);
      }

      return null;
    });
    await pair.clock.pass(10 * MINUTE);
    expect(types).not.toContain(ControlType.LocationMove);
    expect(found(boris, boris, id)).toBeUndefined();
  });

  it('goes by what is chosen when it comes: turned off meanwhile, ours stays and nothing waits', async () => {
    const pair = await allowing();
    const { anna, boris } = pair;
    const id = write(boris, 'Mine');

    await settled(pair);
    anna.goOffline();
    await pair.clock.pass(2 * MINUTE);
    await anna.finish(app => app.deleteMessage(anna.chat, p(id), true));
    boris.do(app => app.setEveryoneMay(Permission.DeleteOurs, false));

    const deletes = deletesOf(pair);

    anna.goOnline();
    await pair.connect();
    await settled(pair);
    expect(deletes).toEqual([{ t: ControlType.Delete, id }]);
    expect(isThere(boris, boris, id)).toBe(true);
    expect(isThere(anna, boris, id)).toBe(false);
    await pair.eventually('heard', () => lets(pair) === undefined);
  });

  it('only her: she hears it, also after a reload, and can', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const id = write(boris, 'Mine');

    await settled(pair);
    boris.do(app => app.setExceptions(Permission.DeleteOurs, [boris.chat]));
    await pair.eventually('heard', () => lets(pair) === true);
    expect(boris.state.settings.letDelete).toBe(false);

    await boris.reload();
    await pair.connect();
    await anna.finish(app => app.deleteMessage(anna.chat, p(id), true));
    await pair.eventually('gone', () => !isThere(boris, boris, id));

    boris.do(app => app.setExceptions(Permission.DeleteOurs, []));
    await pair.eventually('heard it is over', () => lets(pair) === undefined);
  });

  it('all but her: she hears it, and is refused when she asks before that', async () => {
    const pair = await allowing();
    const { anna, boris } = pair;
    const id = write(boris, 'Mine');

    await settled(pair);
    anna.goOffline();
    await pair.clock.pass(2 * MINUTE);
    await anna.finish(app => app.deleteMessage(anna.chat, p(id), true));
    boris.do(app => app.setExceptions(Permission.DeleteOurs, [boris.chat]));

    anna.goOnline();
    await pair.connect();
    await settled(pair);
    await pair.eventually('heard', () => lets(pair) === undefined);
    expect(isThere(boris, boris, id)).toBe(true);
    expect(boris.state.settings.letDelete).toBe(true);
  });

  it('can\'t be taken by an app that asks anyway', async () => {
    const pair = await createPair();
    const { anna, boris } = pair;
    const id = write(boris, 'Mine');

    await settled(pair);
    anna.do(app => app.letDeleteHeard({ id: anna.chat, on: true }));

    const deletes = deletesOf(pair);

    await anna.finish(app => app.deleteMessage(anna.chat, p(id), true));
    await settled(pair);
    expect(deletes).toHaveLength(1);
    expect(isThere(boris, boris, id)).toBe(true);
  });

  it('still goes when the chat is deleted here before they heard it', async () => {
    const pair = await allowing();
    const { anna, boris } = pair;
    const id = write(boris, 'Mine');
    const kept = write(boris, 'Stays with me');

    await settled(pair);
    anna.goOffline();
    await pair.clock.pass(2 * MINUTE);
    await anna.finish(app => app.deleteMessage(anna.chat, p(id), true));
    anna.do(app => app.removeChat(anna.chat));
    await pair.clock.pass(1_000);
    await anna.reload();
    anna.goOnline();
    await pair.connect();
    await pair.eventually('gone', () => !isThere(boris, boris, id));
    await settled(pair);
    expect(isThere(boris, boris, kept)).toBe(true);
  });
});
