import { type Message, MessageAuthor, MessageKind } from '../../../src/core/chat/types.ts';
import { SMALLER_LEAST_BYTES, SMALLER_VIDEO_LEAST_BYTES } from '../../../src/core/media/config.ts';
import type { ControlMessage } from '../../../src/core/webrtc/types.ts';
import { createPair, MINUTE, type Pair, type Side } from './createPair.ts';
import { createRandom } from './createRandom.ts';
import { disagreements, nameOf } from './disagreements.ts';
import { Fault } from './createNetwork.ts';
import { stillWaits } from './stillWaits.ts';
import { chatOf } from '../../../src/core/chat/chatOf.ts';
import { Permission } from '../../../src/core/privacy/types.ts';

type Pick = <T>(list: readonly T[]) => T;
type Scene = { pair: Pair; side: Side; pick: Pick; random: () => number; gone: Record<string, Set<string>> };
// Something a person or the world does; returns what it did in words, or null when it can't be done now.
type Action = { weight: number; run: (scene: Scene) => Promise<string | null> | string | null };

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const EMOJIS = ['👍', '❤️', '🎉', ''];
// What the app says of what the runs do to it.
const EXPECTED = ['errors.noRelay', 'on the page', 'could not be made smaller'];
// From the last thing done to closing the app.
const CLOSE_MS = 20;

const said = ({ pick, random }: Scene) => Array.from({ length: 1 + Math.floor(random() * 6) }, () => pick(WORDS))
  .join(' ');

type Shown = Exclude<Message, { kind: MessageKind.Deleted }>;

const pickMessage = ({ side, pick }: Scene, fits: (message: Shown) => boolean = () => true): Shown | null => {
  const list = side.messages(side.chat).filter((message): message is Shown => message.kind !== MessageKind.Deleted
    && message.from !== MessageAuthor.System && fits(message));

  return list.length ? pick(list) : null;
};

const isOurs = (message: Message) => message.from === MessageAuthor.Me;

const ACTIONS: Record<string, Action> = {
  text: {
    weight: 20,
    run: (scene) => {
      const words = said(scene);

      scene.side.do(app => app.sendMessage(scene.side.chat, words));

      return `writes "${words}"`;
    },
  },
  reply: {
    weight: 8,
    run: (scene) => {
      const { side, random } = scene;
      const message = pickMessage(scene);
      const text = message?.kind === MessageKind.Text ? message.text.split(' ') : [];

      if (!message) {
        return null;
      }

      side.do(app => app.replyStarted({
        key: side.chat,
        id: message.id,
        ...(text.length > 1 && random() < 0.5 ? { part: { text: text[0], at: 0 } } : {}),
      }));
      side.do(app => app.sendMessage(side.chat, said(scene)));

      return `answers ${message.id}`;
    },
  },
  edit: {
    weight: 10,
    run: async (scene) => {
      const { side } = scene;
      const message = pickMessage(scene, m => isOurs(m) && (m.kind === MessageKind.Text
        || (m.kind === MessageKind.File && m.caption !== undefined)));

      if (!message) {
        return null;
      }

      await side.finish(app => app.editMessage(side.chat, message.id, said(scene)));

      return `edits ${message.id}`;
    },
  },
  delete: {
    weight: 6,
    run: async (scene) => {
      const { side, random, gone, pair } = scene;
      const message = pickMessage(scene);

      if (!message) {
        return null;
      }

      // Both let the other delete their messages (see randomRun); until it is heard, theirs goes here only.
      const lets = side.state.contacts.list[0].letsDelete === true;
      const everyone = random() < 0.6 && (isOurs(message) || lets);
      const name = nameOf(side, pair, message);

      // Ours deleted here may have been taken back before it left, so the other side may not have it either.
      [side, ...(isOurs(message) || everyone ? [pair.other(side)] : [])].forEach(who => gone[who.name].add(name));

      if (isOurs(message) && !everyone) {
        gone[pair.other(side).name].delete(name);
        gone.maybe.add(name);
      }

      await side.finish(app => app.deleteMessage(side.chat, message.id, everyone));

      return `deletes ${message.id}${everyone ? ' for everyone' : ''}`;
    },
  },
  react: {
    weight: 10,
    run: (scene) => {
      const { side, pick } = scene;
      const message = pickMessage(scene);

      if (!message) {
        return null;
      }

      const emoji = pick(EMOJIS);

      side.do(app => app.reactToMessage(side.chat, message.id, emoji));

      return `reacts ${emoji || 'no more'} to ${message.id}`;
    },
  },
  see: {
    weight: 8,
    run: (scene) => {
      const { side } = scene;
      const message = pickMessage(scene, m => !isOurs(m));

      if (!message) {
        return null;
      }

      side.do(app => app.seeMessages(side.chat, message.id));

      return `sees ${message.id}`;
    },
  },
  pin: {
    weight: 4,
    run: (scene) => {
      const { side, random, pair } = scene;
      const message = pickMessage(scene);

      if (!message) {
        return null;
      }

      // Pins for everyone from one side only: two that cross leave each side as the other wanted it.
      const everyone = side === pair.anna;
      const on = random() < 0.6;

      side.do(app => (on ? app.pinMessage : app.unpinMessage)(side.chat, message.id, everyone));

      return `${on ? 'pins' : 'unpins'} ${message.id}`;
    },
  },
  file: {
    weight: 8,
    run: async (scene) => {
      const { side, random, pick } = scene;
      const size = pick([1, 100, 20_000, 60_000]);
      const byte = pick([1, 2, 3]);
      const content = Uint8Array.from({ length: size }, (_, i) => (i * byte * 31) ^ (i >> 7));
      const caption = random() < 0.5 ? said(scene) : undefined;

      await side.finish(app => app.sendFiles(side.chat, [side.file(`${size}-${byte}.bin`, content)], { caption }));

      return `sends a file of ${size} bytes`;
    },
  },
  // Sent smaller: it joins the chat at once, and goes once its copy is made.
  photo: {
    weight: 5,
    run: async (scene) => {
      const { side, random, pick } = scene;
      const ms = pick([20, 1_000, 40_000]);
      const caption = random() < 0.5 ? said(scene) : undefined;

      side.drawIn(ms);
      await side.finish(app => app.sendFiles(side.chat, [
        side.file('photo.png', new Uint8Array(SMALLER_LEAST_BYTES * 2).fill(pick([1, 2, 3])), 'image/png'),
      ], { caption }));

      return `sends a photo made smaller in ${ms} ms`;
    },
  },
  video: {
    weight: 2,
    run: async (scene) => {
      const { side, pick } = scene;
      const ms = pick([20, 5_000, 90_000]);
      const breaks = pick([0, 0, 0, 1, 2]);

      side.filmIn({ ms, breaks });
      await side.finish(app => app.sendFiles(side.chat, [
        side.file('film.mov', new Uint8Array(SMALLER_VIDEO_LEAST_BYTES).fill(pick([1, 2])), 'video/quicktime'),
      ]));

      return `sends a video made smaller in ${ms} ms${breaks ? `, broken ${breaks} times` : ''}`;
    },
  },
  place: {
    weight: 3,
    run: ({ side, random }) => {
      side.do(app => app.sendLocation(side.chat, { lat: random() * 80, lng: random() * 170 }));

      return 'sends a place';
    },
  },
  live: {
    weight: 3,
    run: ({ side, random }) => {
      const point = { lat: random() * 80, lng: random() * 170 };

      side.do(app => app.startLiveLocation(side.chat, point, 8 * 60 * MINUTE));

      return 'shares a live location';
    },
  },
  stop: {
    weight: 3,
    run: (scene) => {
      const { side, pair } = scene;
      const live = pickMessage(scene, m => isOurs(m) && m.kind === MessageKind.Location
        && (m.liveUntil ?? 0) > pair.world.time());

      if (!live) {
        return null;
      }

      side.do(app => app.stopLiveLocation(side.chat, live.id));

      return `stops ${live.id}`;
    },
  },
  move: {
    weight: 3,
    run: ({ side, random }) => {
      side.move(random() * 80, random() * 170);

      return 'moves';
    },
  },
  wait: {
    weight: 40,
    run: async ({ pair, pick }) => {
      const ms = pick([1, 20, 35, 70, 200, 1_000, 5_000, 30_000]);

      await pair.clock.pass(ms);

      return `${ms} ms pass`;
    },
  },
  cut: {
    weight: 5,
    run: ({ pair }) => {
      pair.network.cut();

      return 'the connection dies';
    },
  },
  cutAt: {
    weight: 5,
    run: ({ pair, random, pick }) => {
      const nth = 1 + Math.floor(random() * 6);
      const fault = pick([Fault.Before, Fault.After]);
      let seen = 0;

      pair.network.watch((_from, data, label) => {
        // The messages that matter: changes, answers, and files' parts.
        if (label === 'control' && !('n' in (JSON.parse(data as string) as ControlMessage))) {
          return null;
        }

        seen += 1;

        if (seen < nth) {
          return null;
        }

        pair.network.watch(null);

        return fault;
      });

      return `the connection will die ${fault === Fault.Before ? 'before' : 'after'} message ${nth}`;
    },
  },
  offline: {
    weight: 3,
    run: ({ side }) => {
      if (!side.isOnline) {
        return null;
      }

      side.goOffline();

      return 'goes offline';
    },
  },
  online: {
    weight: 6,
    run: ({ side }) => {
      if (side.isOnline) {
        return null;
      }

      side.goOnline();

      return 'goes online';
    },
  },
  reload: {
    weight: 4,
    run: async ({ side, pair }) => {
      // Nobody closes the app in the very instant they write.
      await pair.clock.pass(CLOSE_MS);
      await side.reload();

      return 'opens the app again';
    },
  },
  open: {
    weight: 8,
    run: ({ side }) => {
      side.do(app => app.selectConversation(side.chat));

      return 'opens the chat';
    },
  },
};

const LIST = Object.values(ACTIONS).flatMap(action => Array.from({ length: action.weight }, () => action.run));

// Everything works again, and time passes until nothing waits.
const heal = async (pair: Pair) => {
  pair.network.watch(null);

  for (const side of [pair.anna, pair.boris]) {
    if (!side.isOnline) {
      side.goOnline();
    }

    // Live locations end, so both sides show where they ended.
    side.messages(side.chat).forEach((message) => {
      if (message.kind === MessageKind.Location && isOurs(message) && (message.liveUntil ?? 0) > pair.world.time()) {
        side.do(app => app.stopLiveLocation(side.chat, message.id));
      }
    });
  }

  await pair.connect();
  await pair.eventually('nothing waits', () => !stillWaits(pair.anna) && !stillWaits(pair.boris));
  // What is saved a moment later is saved.
  await pair.clock.pass(1_000);
};

// Reads the whole chat: only its newest messages are loaded when the app opens (see Chat.gaps).
const loadAll = async ({ anna, boris }: Pair) => {
  for (const side of [anna, boris]) {
    let gap = chatOf(side.state.chat, side.chat).gaps[0];

    while (gap !== undefined) {
      const first = gap;

      await side.finish(app => app.loadOlder(side.chat, first));
      gap = chatOf(side.state.chat, side.chat).gaps[0];
    }
  }
};

// Two people do `steps` random things while the world does its worst; now and then everything is let come to rest, and
// their chats must agree. The same `seed` does the same again. Resolves with what went wrong and what was done before
// it, or null.
export const randomRun = async (seed: number, steps: number, restEvery = 40): Promise<string | null> => {
  const random = createRandom(seed);

  const pick: Pick = list => list[Math.floor(random() * list.length)];

  const pair = await createPair(seed);

  [pair.anna, pair.boris].forEach(side => side.do(app => app.setEveryoneMay(Permission.DeleteOurs, true)));

  // `maybe`: deleted by its writer for themselves, perhaps before it left.
  const gone: Record<string, Set<string>> = { anna: new Set(), boris: new Set(), maybe: new Set() };
  const did: string[] = [];

  const failed = (what: string[]) => [
    `Seed ${seed}, after ${did.length} steps:`,
    ...what,
    'Before it:',
    ...did.slice(-60),
  ].join('\n');

  const check = () => {
    const odd = disagreements(pair, gone)
      .filter(line => !(line.endsWith(' only') && gone.maybe.has(line.split(' ')[0])));
    const problems = [pair.anna, pair.boris]
      .flatMap(side => side.problems.map(text => `${side.name}: ${text}`));

    // Offline, the app says that no relay took its note; there are no workers here to make a photo smaller; and videos
    // that break are said too.
    return [...odd, ...problems.filter(text => !EXPECTED.some(part => text.includes(part)))];
  };

  for (let step = 1; step <= steps; step += 1) {
    const side = pick([pair.anna, pair.boris]);

    try {
      const what = await pick(LIST)({ pair, side, pick, random, gone });

      if (what !== null) {
        did.push(`${step}. ${pair.clock.now()} ms: ${side.name} ${what}`);
      }

      if (step % restEvery === 0 || step === steps) {
        await heal(pair);
        did.push(`${step}. ${pair.clock.now()} ms: at rest`);

        await loadAll(pair);

        const odd = check();

        if (odd.length) {
          return failed(odd);
        }

        // What is saved is the same.
        await pair.anna.reload();
        await pair.boris.reload();
        did.push('both open the app again');

        await loadAll(pair);

        const saved = check();

        if (saved.length) {
          return failed(saved);
        }
      }
    } catch (err) {
      return failed([err instanceof Error ? err.stack ?? err.message : String(err)]);
    }
  }

  return null;
};
