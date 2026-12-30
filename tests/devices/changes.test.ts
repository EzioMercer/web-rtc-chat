import { describe, expect, it } from 'vitest';
import {
  FileStatus,
  type FileMessage,
  type LocationMessage,
  MessageKind,
  NoteType,
  type TextMessage,
} from '../../src/core/chat/types.ts';
import { ControlType } from '../../src/core/webrtc/types.ts';
import { Fault } from './harness/createNetwork.ts';
import { createPair, found, isAck, isBatchWith, MINUTE, type Pair, type Side } from './harness/createPair.ts';
import { stillWaits } from './harness/stillWaits.ts';
import { chatOf } from '../../src/core/chat/chatOf.ts';
import { Permission } from '../../src/core/privacy/types.ts';

// Everything a person can do in a chat that the other side must hear of, each done at every awkward moment: whatever
// breaks, it is there in the end, once, and nothing waits any more.

type Scene = { pair: Pair; from: Side; to: Side };

type Change = {
  name: string;
  // What it goes as.
  type: ControlType;
  // Makes what is changed (there on both sides before anything breaks), and returns its id.
  before?: (scene: Scene) => Promise<string>;
  // Does it; returns the new message's id, if it makes one.
  act: (scene: Scene, id: string) => Promise<string | undefined> | string | undefined | void;
  there: (scene: Scene, id: string) => boolean;
  // It alone never makes the app connect.
  quiet?: boolean;
};

const last = (side: Side) => side.messages(side.chat).at(-1)?.id ?? '';

const write = (side: Side, words: string) => {
  side.do(app => app.sendMessage(side.chat, words));

  return last(side);
};

const theirText = async ({ pair, from, to }: Scene) => {
  const id = write(to, 'Their words, to be answered');

  await pair.eventually('their text', () => found(from, to, id) !== undefined && !stillWaits(to));

  return id;
};

const ourText = async ({ pair, from, to }: Scene) => {
  const id = write(from, 'Our first words');

  await pair.eventually('our text', () => found(to, from, id) !== undefined && !stillWaits(from));

  return id;
};

// They let us delete their messages from their device too, and we heard it.
const lets = ({ pair, from, to }: Scene) => {
  to.do(app => app.setEveryoneMay(Permission.DeleteOurs, true));

  return pair.eventually('allowed', () => from.state.contacts.list[0].letsDelete === true);
};

const sendFile = async (side: Side, file: File, extra = {}) => {
  await side.finish(app => app.sendFiles(side.chat, [file], extra));

  return last(side);
};

const isDone = (side: Side, from: Side, id: string) => {
  const message = found(side, from, id);

  return message?.kind === MessageKind.File && message.status === FileStatus.Done;
};

const ourFile = async (scene: Scene) => {
  const { pair, from, to } = scene;
  const id = await sendFile(from, from.file('a.txt', 'content'), { caption: 'Caption as written' });

  await pair.eventually('our file', () => isDone(to, from, id) && isDone(from, from, id));

  return id;
};

const isGone = (side: Side, from: Side, id: string) => {
  const message = found(side, from, id);

  return message === undefined || message.kind === MessageKind.Deleted;
};

// The other side's id of a message `to` wrote, or `from`'s own.
const p = (id: string) => `p.${id}`;

const PLACE = { lat: 40.4, lng: 49.8, accuracy: 5 };

const CHANGES: Change[] = [
  {
    name: 'a text',
    type: ControlType.Text,
    act: ({ from }) => write(from, 'Hello'),
    there: ({ to, from }, id) => (found(to, from, id) as TextMessage | undefined)?.text === 'Hello',
  },
  {
    name: 'a reply to some words',
    type: ControlType.Text,
    before: theirText,
    act: ({ from }, id) => {
      from.do(app => app.replyStarted({ key: from.chat, id: p(id), part: { text: 'words', at: 6 } }));

      return write(from, 'An answer');
    },
    there: ({ to, from }, id) => {
      const answer = found(to, from, id) as TextMessage | undefined;
      const answered = to.messages(to.chat).find(message => message.id === answer?.replyTo) as TextMessage | undefined;

      return answered?.text === 'Their words, to be answered'
        && answer?.part !== undefined && 'at' in answer.part && answer.part.at === 6
        && answered.replies?.length === 1;
    },
  },
  {
    name: 'a reply to a part of a voice message',
    type: ControlType.Text,
    before: async ({ pair, from, to }) => {
      const id = await sendFile(to, to.file('voice.webm', 'said', 'audio/webm'), {
        note: { type: NoteType.Voice, duration: 9_000 },
      });

      await pair.eventually('their voice message', () => isDone(from, to, id) && !stillWaits(to));

      return id;
    },
    act: ({ from }, id) => {
      from.do(app => app.replyStarted({ key: from.chat, id: p(id), part: { from: 2_000, to: 3_500 } }));

      return write(from, 'An answer');
    },
    there: ({ to, from }, id) => {
      const answer = found(to, from, id) as TextMessage | undefined;

      return answer?.part !== undefined && 'from' in answer.part
        && answer.part.from === 2_000 && answer.part.to === 3_500;
    },
  },
  {
    name: 'an edit of a text',
    type: ControlType.Edit,
    before: ourText,
    act: async ({ from }, id) => void await from.finish(app => app.editMessage(from.chat, id, 'Our better words')),
    there: ({ to, from }, id) => (found(to, from, id) as TextMessage).text === 'Our better words'
      && (found(to, from, id) as TextMessage).edited === 1,
  },
  {
    name: 'an edit of a caption',
    type: ControlType.Edit,
    before: ourFile,
    act: async ({ from }, id) => void await from.finish(app => app.editMessage(from.chat, id, 'Caption corrected')),
    there: ({ to, from }, id) => (found(to, from, id) as FileMessage).caption === 'Caption corrected',
  },
  {
    name: 'a file with a caption',
    type: ControlType.FileOffer,
    act: ({ from }) => sendFile(from, from.file('b.txt', 'x'.repeat(5_000)), { caption: 'Look' }),
    there: ({ to, from }, id) => isDone(to, from, id) && isDone(from, from, id)
      && (found(to, from, id) as FileMessage).caption === 'Look',
  },
  {
    name: 'a voice message',
    type: ControlType.FileOffer,
    act: ({ from }) => sendFile(from, from.file('voice.webm', 'sound', 'audio/webm'), {
      note: { type: NoteType.Voice, duration: 1_200, wave: [1, 2, 3] },
    }),
    there: ({ to, from }, id) => isDone(to, from, id) && isDone(from, from, id)
      && (found(to, from, id) as FileMessage).note?.duration === 1_200,
  },
  {
    name: 'a place',
    type: ControlType.Location,
    act: ({ from }) => from.do(app => app.sendLocation(from.chat, PLACE)) ?? undefined,
    there: ({ to, from }, id) => (found(to, from, id) as LocationMessage | undefined)?.lat === PLACE.lat,
  },
  {
    name: 'a live location stopped',
    type: ControlType.LocationStop,
    before: async ({ pair, from, to }) => {
      from.do(app => app.startLiveLocation(from.chat, PLACE, 60 * MINUTE));

      const id = last(from);

      await pair.eventually('the live location', () => found(to, from, id) !== undefined
        && !(found(from, from, id) as LocationMessage).pending);

      return id;
    },
    act: ({ from }, id) => from.do(app => app.stopLiveLocation(from.chat, id)),
    there: ({ pair, to, from }, id) => ((found(to, from, id) as LocationMessage).liveUntil ?? 0)
      < pair.world.time() + MINUTE,
  },
  {
    name: 'a text deleted for everyone',
    type: ControlType.Delete,
    before: ourText,
    act: async ({ from }, id) => void await from.finish(app => app.deleteMessage(from.chat, id, true)),
    there: ({ to, from }, id) => isGone(to, from, id),
  },
  {
    name: 'a file deleted for everyone',
    type: ControlType.Delete,
    before: ourFile,
    act: async ({ from }, id) => void await from.finish(app => app.deleteMessage(from.chat, id, true)),
    there: ({ to, from }, id) => isGone(to, from, id),
  },
  {
    name: 'a text of theirs deleted for everyone, as they let us',
    type: ControlType.Delete,
    before: async (scene) => {
      await lets(scene);

      return theirText(scene);
    },
    act: async ({ from }, id) => void await from.finish(app => app.deleteMessage(from.chat, p(id), true)),
    there: ({ to, from }, id) => isGone(to, to, id) && isGone(from, to, id),
  },
  {
    name: 'a file of theirs deleted for everyone, as they let us',
    type: ControlType.Delete,
    before: async (scene) => {
      const { pair, from, to } = scene;

      await lets(scene);

      const id = await sendFile(to, to.file('c.txt', 'content'));

      await pair.eventually('their file', () => isDone(from, to, id) && isDone(to, to, id));

      return id;
    },
    act: async ({ from }, id) => void await from.finish(app => app.deleteMessage(from.chat, p(id), true)),
    there: ({ to, from }, id) => isGone(to, to, id) && isGone(from, to, id),
  },
  {
    name: 'a pin for everyone',
    type: ControlType.Pin,
    before: theirText,
    act: ({ from }, id) => from.do(app => app.pinMessage(from.chat, p(id), true)),
    there: ({ to }, id) => Boolean(chatOf(to.state.chat, to.chat).pins.shared?.includes(id)),
  },
  {
    name: 'an unpin for everyone',
    type: ControlType.Unpin,
    before: async (scene) => {
      const { pair, from, to } = scene;
      const id = await ourText(scene);

      from.do(app => app.pinMessage(from.chat, id, true));
      await pair.eventually('the pin', () => chatOf(to.state.chat, to.chat).pins.shared?.includes(p(id)) === true
        && !stillWaits(from));

      return id;
    },
    act: ({ from }, id) => from.do(app => app.unpinMessage(from.chat, id, true)),
    there: ({ to }) => !chatOf(to.state.chat, to.chat).pins.shared?.length,
  },
  {
    name: 'a reaction',
    type: ControlType.React,
    before: theirText,
    act: ({ from }, id) => from.do(app => app.reactToMessage(from.chat, p(id), '👍')),
    there: ({ to }, id) => (found(to, to, id) as TextMessage).reactions?.theirs === '👍',
  },
  {
    name: 'a reaction taken away',
    type: ControlType.React,
    before: async (scene) => {
      const { pair, from, to } = scene;
      const id = await theirText(scene);

      from.do(app => app.reactToMessage(from.chat, p(id), '👍'));
      await pair.eventually('the reaction', () => (found(to, to, id) as TextMessage).reactions?.theirs === '👍'
        && !stillWaits(from));

      return id;
    },
    act: ({ from }, id) => from.do(app => app.reactToMessage(from.chat, p(id), '')),
    there: ({ to }, id) => !(found(to, to, id) as TextMessage).reactions?.theirs,
  },
  {
    name: 'a message read',
    type: ControlType.Seen,
    before: theirText,
    act: ({ from }, id) => from.do(app => app.seeMessages(from.chat, p(id))),
    there: ({ to }, id) => Boolean((found(to, to, id) as TextMessage).seen),
    quiet: true,
  },
  {
    name: 'the chat deleted for everyone',
    type: ControlType.ChatDelete,
    before: async (scene) => {
      await ourText(scene);

      return theirText(scene);
    },
    act: ({ from }) => from.do(app => app.deleteChatForEveryone(from.chat)),
    there: ({ to }) => to.messages(to.chat).every(({ kind }) => kind === MessageKind.Deleted),
  },
];

type Moment = {
  name: string;
  // Sets the scene for it, does it (`act`), and lets it break.
  run: (scene: Scene, act: () => Promise<void>, type: ControlType) => Promise<void>;
};

const MOMENTS: Moment[] = [
  { name: 'while connected', run: (_scene, act) => act() },
  {
    name: 'while we are offline',
    run: async ({ pair, from }, act) => {
      from.goOffline();
      await pair.clock.pass(2 * MINUTE);
      await act();
      await pair.clock.pass(2 * MINUTE);
      from.goOnline();
    },
  },
  {
    name: 'while we are offline, and the app is closed before we are back',
    run: async ({ pair, from }, act) => {
      from.goOffline();
      await pair.clock.pass(2 * MINUTE);
      await act();
      await pair.clock.pass(1_000);
      from.close();
      from.goOnline();
      await pair.clock.pass(MINUTE);
      await from.open();
    },
  },
  {
    name: 'while we aren\'t connected, though both of us are there',
    run: async ({ pair, from }, act, type) => {
      from.goOffline();
      await pair.clock.pass(2 * MINUTE);
      from.goOnline();
      await pair.clock.pass(MINUTE);
      expect(pair.isConnected()).toBe(false);
      await act();

      // Nobody waits for the next try (see connectWaiting): the change itself connects us.
      if (type !== ControlType.Seen) {
        await pair.eventually('connected at once', pair.isConnected, 5_000);
      }
    },
  },
  {
    name: 'while they are away',
    run: async ({ pair, to }, act) => {
      to.close();
      await pair.clock.pass(2 * MINUTE);
      await act();
      await pair.clock.pass(5 * MINUTE);
      await to.open();
      await pair.connect(to);
    },
  },
  {
    name: 'when the connection breaks before it arrives',
    run: async ({ pair, from }, act, type) => {
      pair.breakAt(from, isBatchWith(type), Fault.Before);
      await act();
    },
  },
  {
    name: 'when their app is gone before it is saved there',
    run: async ({ pair, from, to }, act, type) => {
      pair.breakAt(from, isBatchWith(type), Fault.After, to.close);
      await act();
      await pair.eventually('their app gone', () => !to.isOpen);
      await pair.clock.pass(1_000);
      await to.open();
    },
  },
  {
    name: 'when it is saved there and the answer is lost',
    run: async ({ pair, to }, act) => {
      pair.breakAt(to, isAck, Fault.Before);
      await act();
    },
  },
  {
    name: 'when our app is gone before the answer comes',
    run: async ({ pair, from, to }, act) => {
      pair.breakAt(to, isAck, Fault.Before, from.close);
      await act();
      await pair.eventually('our app gone', () => !from.isOpen);
      await pair.clock.pass(1_000);
      await from.open();
    },
  },
];

// Does `change` at `moment` between the two, and waits until it is there and nothing waits. The pair is left connected.
const go = async (pair: Pair, { type, before, act, there, quiet }: Change, moment: Moment) => {
  const scene = { pair, from: pair.anna, to: pair.boris };
  let id = await before?.(scene) ?? '';

  await moment.run(scene, async () => {
    id = await act(scene, id) ?? id;
  }, type);

  if (quiet) {
    await pair.connect(scene.to);
  }

  await pair.eventually('it is there', () => scene.to.isOpen && scene.from.isOpen && there(scene, id));
  await pair.eventually('nothing waits', () => !stillWaits(scene.from));

  for (const side of [scene.from, scene.to]) {
    const ids = side.messages(side.chat).map(message => message.id);

    expect(new Set(ids).size, 'each message once').toBe(ids.length);
    expect(side.problems.splice(0), `${side.name}'s console`).toEqual([]);
  }

  await pair.connect();
};

describe('gets there, whatever happens', () => {
  it.each(CHANGES)('$name', async (change) => {
    const broken: string[] = [];
    let pair: Pair | null = null;

    // One after another between the same two, which is quicker; after a failure two new ones.
    for (const moment of MOMENTS) {
      pair ??= await createPair();

      try {
        await go(pair, change, moment);
      } catch (err) {
        broken.push(`${moment.name}: ${err instanceof Error ? err.message : String(err)}`);
        pair = null;
      }
    }

    expect(broken.join('\n\n')).toBe('');
  });
});
