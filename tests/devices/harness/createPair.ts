import { peerMessageId } from '../../../src/core/chat/peerMessageId.ts';
import { ProtectionMode } from '../../../src/core/identity/types.ts';
import { ControlType, type ControlMessage } from '../../../src/core/webrtc/types.ts';
import { SessionStatus } from '../../../src/store/sessions/types.ts';
import type { Device } from './createDevice.ts';
import { Fault } from './createNetwork.ts';
import { createWorld } from './createWorld.ts';

// One of the two, with its chat with the other.
export type Side = Device & { chat: string };

export const MINUTE = 60_000;

const invite = async (from: Device, to: Device, pass: (ms: number) => Promise<void>) => {
  await from.finish(app => app.createInvite());
  to.do(app => app.openInvite(from.state.invites.mine?.link ?? ''));
  await to.finish(app => app.acceptReceivedInvite(from.name, null));
  await from.finish(app => app.acceptRequest(from.state.invites.requests[0].id, to.name, null));
  await pass(2_000);
};

// Two devices that added each other with an invite and are connected, each with its (empty) chat. `seed`: the same one
// gives the same keys, ids and so the same run.
export const createPair = async (seed = 1) => {
  const world = await createWorld();
  const { clock, network } = world;
  const devices = [await world.device('anna', seed * 2), await world.device('boris', seed * 2 + 1)];

  for (const device of devices) {
    await device.finish(app => app.setupIdentity({ mode: ProtectionMode.Device }));
  }

  await invite(devices[0], devices[1], clock.pass);

  const [anna, boris] = devices.map(device => Object.assign(device, { chat: device.state.contacts.list[0].id }));

  const status = ({ isOpen, state, chat }: Side) => isOpen && state.sessions.status[chat] === SessionStatus.Connected;

  const pair = {
    world,
    clock,
    network,
    anna,
    boris,
    other: (side: Side) => (side === anna ? boris : anna),
    isConnected: () => status(anna) && status(boris),
    // Lets time pass until `done`; what never comes in `ms` is an error, with both sides' connection logs.
    eventually: async (what: string, done: () => boolean, ms = 10 * MINUTE) => {
      if (!await clock.until(done, ms)) {
        const logs = [anna, boris].filter(side => side.isOpen)
          .map(({ name, state, chat }) => [`${name}:`, ...(state.sessions.log[chat] ?? []).slice(-15)].join('\n  '));

        throw new Error(`Never happened: ${what}\n${logs.join('\n')}`);
      }
    },
    // `side` opens the chat, which connects, and again each minute until it did: nobody tries again on their own when
    // the other side didn't hear.
    connect: async (side: Side = anna) => {
      for (let tries = 0; tries < 10 && !pair.isConnected(); tries += 1) {
        side.do(app => app.selectConversation(side.chat));
        side.do(app => app.selectConversation(null));
        await clock.until(pair.isConnected, MINUTE);
      }

      await pair.eventually('connected', pair.isConnected, 0);
    },
    // Breaks the connection at the first message on the control channel from `from` that `is` it, before it arrives or
    // right after. `then` runs at that moment.
    breakAt: (from: Side, is: (message: ControlMessage) => boolean, fault: Fault, then?: () => void) => {
      network.watch((device, data, label) => {
        if (device !== from.name || label !== 'control' || !is(JSON.parse(data as string) as ControlMessage)) {
          return null;
        }

        network.watch(null);

        if (then) {
          clock.task(then);
        }

        return fault;
      });
    },
  };

  return pair;
};

export type Pair = Awaited<ReturnType<typeof createPair>>;

// The message of `side` with this id of its own, or the other's (`from` the one who wrote it).
export const found = (side: Side, from: Side, id: string) => {
  const own = side === from ? id : peerMessageId(id);

  return side.messages(side.chat).find(message => message.id === own);
};

export const isBatchWith = (type: ControlType) => (message: ControlMessage) => message.t === ControlType.Batch
  && message.items.some(({ t }) => t === type);

export const isAck = (message: ControlMessage) => message.t === ControlType.Ack;
