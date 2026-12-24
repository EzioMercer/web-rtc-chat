import type { Clock, Owner } from './createClock.ts';

// One page of a device, as the network sees it.
export type Page = Owner & { device: string; online: () => boolean };

type Data = string | ArrayBuffer;
type Handler = (event: Record<string, unknown>) => void;
type Description = { type: 'offer' | 'answer'; sdp: string };

// What a watcher makes of a message about to arrive from `from`'s device: the connection breaks before it arrives, or
// right after.
export enum Fault {
  Before = 1,
  After,
}

export type Watcher = (from: string, data: Data, label: string) => Fault | null;

type Note = { mailbox: string; event: object; at: number };
type Listener = { onevent: (event: object) => void; oneose?: () => void; onclose?: () => void };
type Subscription = Omit<Listener, 'oneose'> & { page: Page; urls: Set<string>; mailboxes: Set<string> };

// Between two devices, and from a device to a relay and back.
const TRAVEL_MS = 30;
const GATHER_MS = 40;
// As in Chrome: how long after the last answer from the other end a path counts as lost, and then as failed.
const LOST_MS = 5_000;
const FAILED_MS = 30_000;
const RELAY_REFUSED_MS = 3_000;

const read = (sdp: string, name: string) => new RegExp(`^a=${name}:(\\S+)$`, 'm').exec(sdp)?.[1] ?? '';

class Emitter {
  private readonly handlers = new Map<string, Set<Handler>>();
  protected readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  addEventListener(type: string, handler: Handler) {
    this.handlers.set(type, (this.handlers.get(type) ?? new Set()).add(handler));
  }

  removeEventListener(type: string, handler: Handler) {
    this.handlers.get(type)?.delete(handler);
  }

  // To a page that is gone, nothing.
  emit(type: string, event: Record<string, unknown> = {}) {
    if (!this.page.alive) {
      return;
    }

    (this as unknown as Record<string, Handler | null | undefined>)[`on${type}`]?.({ ...event, target: this });
    [...this.handlers.get(type) ?? []].forEach(handler => handler({ ...event, target: this }));
  }
}

// The relays and the direct connections between the devices of one test: like the browser's WebRTC as far as the app
// uses it for data (offers and answers by the usual rules, a path that is lost and found again, channels that keep
// their order and lose what is on its way only when the connection dies). There are no calls in it.
export const createNetwork = (clock: Clock) => {
  const world: Owner = { alive: true };
  const peers = new Map<string, Peer>();
  let watcher: Watcher | null = null;
  // Each end's kind of address, as the connection's statistics say it: 'relay' for the TURN relay.
  let address = 'host';
  let count = 0;

  const newId = (kind: string) => {
    count += 1;

    return `${kind}${count}`;
  };

  class Channel extends Emitter {
    readyState = 'connecting';
    binaryType = 'arraybuffer';
    bufferedAmount = 0;
    bufferedAmountLowThreshold = 0;
    other: Channel | null = null;
    readonly label: string;
    readonly peer: Peer;
    // Sent, not there yet.
    private readonly way: { data: Data; at: number }[] = [];
    private moving = false;
    private closing = false;

    constructor(peer: Peer, label: string) {
      super(peer.owner);
      this.peer = peer;
      this.label = label;
    }

    send(data: Data | ArrayBufferView) {
      if (this.readyState !== 'open') {
        throw new DOMException('The channel is not open', 'InvalidStateError');
      }

      const copy = typeof data === 'string'
        ? data
        : new Uint8Array(ArrayBuffer.isView(data)
          ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
          : new Uint8Array(data)).buffer;

      this.way.push({ data: copy, at: clock.now() + TRAVEL_MS });
      this.bufferedAmount += typeof copy === 'string' ? copy.length : copy.byteLength;
      this.move();
    }

    // Closes once what was sent before is there.
    close() {
      if (this.readyState === 'closed' || this.closing) {
        return;
      }

      this.readyState = 'closing';
      this.closing = true;
      clock.start(world, () => this.gone());
      this.move();
    }

    open() {
      if (this.readyState === 'connecting') {
        this.readyState = 'open';
        this.emit('open');
      }
    }

    // Closed, by whichever side.
    gone() {
      if (this.readyState !== 'closed') {
        this.readyState = 'closed';
        this.emit('close');
      }
    }

    // Brings what is on its way, one at a time, while there is a path; without one it waits.
    move() {
      if (this.moving || !this.peer.path) {
        return;
      }

      if (!this.way.length) {
        if (this.closing) {
          this.other?.gone();
        }

        return;
      }

      this.moving = true;
      clock.start(world, () => {
        this.moving = false;

        if (this.peer.path) {
          this.arrive();
          this.move();
        }
      }, this.way[0].at - clock.now());
    }

    // This end's page is gone, but what it sent is already on its way: it gets there.
    leave() {
      this.way.splice(0).forEach(({ data, at }) => clock.start(world, () => {
        const there = this.other?.peer.owner;

        if (there?.alive && there.online() && watcher?.(this.peer.owner.device, data, this.label) !== Fault.Before) {
          this.other?.emit('message', { data });
        }
      }, at - clock.now()));
    }

    private arrive() {
      const [{ data }] = this.way;
      const fault = watcher?.(this.peer.owner.device, data, this.label) ?? null;

      if (fault === Fault.Before) {
        this.peer.die();

        return;
      }

      this.way.shift();

      const before = this.bufferedAmount;

      this.bufferedAmount -= typeof data === 'string' ? data.length : data.byteLength;
      this.other?.emit('message', { data });

      if (before > this.bufferedAmountLowThreshold && this.bufferedAmount <= this.bufferedAmountLowThreshold) {
        this.emit('bufferedamountlow');
      }

      if (fault === Fault.After) {
        this.peer.die();
      }
    }
  }

  class Peer extends Emitter {
    readonly id = newId('peer');
    readonly owner: Page;
    signalingState = 'stable';
    iceGatheringState = 'new';
    iceConnectionState = 'new';
    connectionState = 'new';
    sctp = null;
    // The other end, once both have each other's descriptions, and whether messages get there now.
    other: Peer | null = null;
    path = false;
    private dead = false;
    private config: object;
    private search = newId('search');
    private restart = false;
    private local: { current: Description | null; pending: Description | null } = { current: null, pending: null };
    private remote: { current: Description | null; pending: Description | null } = { current: null, pending: null };
    private readonly channels: Channel[] = [];
    private waits: number[] = [];

    constructor(page: Page, config: object = {}) {
      super(page);
      this.owner = page;
      this.config = config;
      peers.set(this.id, this);
    }

    get localDescription() {
      const description = this.local.pending ?? this.local.current;

      return description && { ...description, toJSON: () => ({ ...description }) };
    }

    get remoteDescription() {
      return this.remote.pending ?? this.remote.current;
    }

    getConfiguration() {
      return this.config;
    }

    setConfiguration(config: object) {
      this.config = config;
    }

    getSenders() {
      return [];
    }

    getTransceivers() {
      return [];
    }

    async getStats() {
      return new Map<string, object>(this.other
        ? [
            ['transport', { type: 'transport', selectedCandidatePairId: 'pair' }],
            ['pair', { type: 'candidate-pair', localCandidateId: 'ours', remoteCandidateId: 'theirs' }],
            ['ours', { type: 'local-candidate', candidateType: address }],
            ['theirs', { type: 'remote-candidate', candidateType: address }],
          ]
        : []);
    }

    // Every address is in the descriptions.
    addIceCandidate() {
      return Promise.resolve();
    }

    createDataChannel(label: string) {
      const channel = new Channel(this, label);

      this.channels.push(channel);

      if (this.other) {
        clock.start(world, () => this.announce(channel), TRAVEL_MS);
      } else {
        this.negotiate();
      }

      return channel;
    }

    restartIce() {
      this.restart = true;
      this.negotiate();
    }

    async createOffer({ iceRestart = false } = {}) {
      return this.describe('offer', iceRestart || this.restart);
    }

    async createAnswer() {
      return this.describe('answer', this.answersSearch());
    }

    async setLocalDescription(given?: Description) {
      const description = given ?? (this.signalingState === 'have-remote-offer'
        ? await this.createAnswer()
        : await this.createOffer());

      this.search = read(description.sdp, 'ice-ufrag');
      this.restart = false;
      this.iceGatheringState = 'gathering';

      if (description.type === 'offer') {
        this.local.pending = description;
        this.signalingState = 'have-local-offer';
      } else {
        this.local = { current: description, pending: null };
        this.remote = { current: this.remote.pending, pending: null };
        this.signalingState = 'stable';
        this.meet();
      }

      clock.start(this.owner, () => {
        this.iceGatheringState = 'complete';
        this.emit('icegatheringstatechange');
      }, GATHER_MS);
    }

    async setRemoteDescription(description: Description) {
      if (description.type === 'offer') {
        // Both offered: ours is taken back.
        this.local.pending = null;
        this.remote.pending = description;
        this.signalingState = 'have-remote-offer';
      } else if (this.signalingState !== 'have-local-offer') {
        throw new DOMException(`An answer in the wrong state: ${this.signalingState}`, 'InvalidStateError');
      } else {
        this.local = { current: this.local.pending, pending: null };
        this.remote = { current: description, pending: null };
        this.signalingState = 'stable';
        this.meet();
      }
    }

    close() {
      if (this.connectionState === 'closed') {
        return;
      }

      const { other } = this;

      this.signalingState = 'closed';
      this.iceConnectionState = 'closed';
      this.connectionState = 'closed';
      this.stopWaiting();
      this.channels.forEach(channel => channel.close());
      other?.check();
    }

    // The connection dies at once, for both ends: what was on its way is lost.
    die() {
      const ends = [this, this.other].filter(peer => peer !== null);

      // First, as what the app does when it hears of it must find both dead.
      ends.forEach((peer) => {
        peer.dead = true;
        peer.path = false;
        peer.stopWaiting();
      });
      ends.forEach((peer) => {
        peer.channels.forEach(channel => channel.gone());
        peer.state('failed');
      });
    }

    // Whether a message can go between the two ends now, looked at whenever that may have changed.
    check() {
      const { other } = this;

      if (!other) {
        return;
      }

      const ends = [this, other];
      const path = ends.every(peer => peer.owner.alive && peer.owner.online())
        && !ends.some(peer => peer.dead || peer.connectionState === 'failed');

      // Closed with no path: what was on its way never gets there, whenever the path comes back.
      if (!path && ends.some(peer => peer.connectionState === 'closed')) {
        ends.forEach((peer) => {
          peer.dead = true;
        });
      }

      if (path === this.path && path === other.path) {
        return;
      }

      ends.filter(peer => peer.path && !peer.owner.alive && peer.owner.online())
        .forEach(peer => peer.channels.forEach(channel => channel.leave()));
      ends.forEach((peer) => {
        peer.path = path;
        peer.stopWaiting();

        if (path) {
          peer.state('connected');
          peer.channels.forEach(channel => channel.move());
        } else if (peer.connectionState !== 'closed') {
          peer.waits = [
            clock.start(peer.owner, () => peer.state('disconnected'), LOST_MS),
            clock.start(peer.owner, () => peer.state('failed'), FAILED_MS),
          ];
        }
      });
    }

    private state(state: 'checking' | 'connected' | 'disconnected' | 'failed') {
      if (this.connectionState === 'closed' || this.iceConnectionState === state) {
        return;
      }

      this.iceConnectionState = state;
      this.emit('iceconnectionstatechange');
      this.connectionState = state === 'checking' ? 'connecting' : state;
      this.emit('connectionstatechange');
    }

    private stopWaiting() {
      this.waits.forEach(clock.stop);
      this.waits = [];
    }

    private negotiate() {
      clock.start(this.owner, () => this.emit('negotiationneeded'));
    }

    private answersSearch() {
      const [before, now] = [this.remote.current, this.remote.pending].map(d => read(d?.sdp ?? '', 'ice-ufrag'));

      return Boolean(before) && before !== now;
    }

    private describe(type: Description['type'], fresh: boolean): Description {
      const search = fresh ? newId('search') : this.search;

      return {
        type,
        sdp: [
          'v=0',
          `a=peer:${this.id}`,
          `a=fingerprint:sha-256 ${this.id}`,
          `a=ice-ufrag:${search}`,
          'a=candidate:1 1 udp 1 10.0.0.1 1 typ host',
          '',
        ].join('\n'),
      };
    }

    // Both ends have each other's latest description: they look for a path, and find it once both are online.
    private meet() {
      const other = peers.get(read(this.remote.current?.sdp ?? '', 'peer'));

      this.state('checking');

      if (!other || !this.knows(other) || !other.knows(this)) {
        return;
      }

      clock.start(world, () => {
        const ends = [this, other];

        // One that is offline is found once it is back (see check).
        if (ends.some(peer => peer.dead || peer.connectionState === 'closed')) {
          return;
        }

        const first = !this.other;

        ends.forEach((peer) => {
          peer.path = false;
          peer.connectionState = peer.connectionState === 'failed' ? 'connecting' : peer.connectionState;
        });
        [this.other, other.other] = [other, this];
        this.check();

        if (first) {
          ends.forEach(peer => peer.channels.slice().forEach(channel => peer.announce(channel)));
        }
      }, TRAVEL_MS);
    }

    private knows(other: Peer) {
      return this.signalingState === 'stable' && this.remote.current !== null
        && read(this.remote.current.sdp, 'peer') === other.id
        && read(this.remote.current.sdp, 'ice-ufrag') === read(other.local.current?.sdp ?? '', 'ice-ufrag');
    }

    // Opens a channel made here on both ends.
    private announce(channel: Channel) {
      const { other } = this;

      if (!other || channel.readyState !== 'connecting') {
        return;
      }

      // Without a path the other end can't hear of it yet.
      if (!this.path) {
        if (this.connectionState !== 'closed' && this.connectionState !== 'failed') {
          clock.start(this.owner, () => this.announce(channel), TRAVEL_MS);
        }

        return;
      }

      const theirs = new Channel(other, channel.label);

      [channel.other, theirs.other] = [theirs, channel];
      other.channels.push(theirs);
      theirs.readyState = 'open';
      other.emit('datachannel', { channel: theirs });
      theirs.emit('open');
      channel.open();
    }
  }

  const subscriptions = new Set<Subscription>();
  // The notes the relays still have, and how long they keep one (ms): not at all, unless told otherwise.
  let kept: Note[] = [];
  let keepMs = 0;

  const end = (subscription: Subscription) => {
    if (subscriptions.delete(subscription)) {
      subscription.onclose?.();
    }
  };

  // The relays, as nostr-tools' pool shows them to `page`: a note goes to whoever listens right now, and to whoever
  // begins to while it is kept.
  const poolFor = (page: Page) => class {
    private readonly urls = new Set<string>();

    subscribeMany(urls: string[], filter: Record<string, string[]>, { onevent, oneose, onclose }: Listener) {
      const mailboxes = new Set(filter['#p']);
      const subscription: Subscription = { page, urls: new Set(urls), mailboxes, onevent, onclose };

      urls.forEach(url => this.urls.add(url));
      subscriptions.add(subscription);
      clock.start(page, () => {
        if (!subscriptions.has(subscription)) {
          return;
        }

        if (page.online()) {
          kept = kept.filter(({ at }) => clock.now() - at < keepMs);
          kept.filter(({ mailbox }) => mailboxes.has(mailbox)).forEach(({ event }) => onevent(event));
        }

        oneose?.();

        if (!page.online()) {
          end(subscription);
        }
      }, page.online() ? 2 * TRAVEL_MS : RELAY_REFUSED_MS);

      return { close: () => end(subscription) };
    }

    publish(urls: string[], event: Note['event'] & { tags: string[][] }) {
      const mailbox = event.tags.find(tag => tag[0] === 'p')?.[1] ?? '';

      urls.forEach(url => this.urls.add(url));

      if (page.online()) {
        clock.start(world, () => {
          if (keepMs) {
            kept.push({ mailbox, event, at: clock.now() });
          }

          subscriptions.forEach((subscription) => {
            if (subscription.mailboxes.has(mailbox) && subscription.page.alive && subscription.page.online()) {
              subscription.onevent(event);
            }
          });
        }, 2 * TRAVEL_MS);
      }

      return urls.map(() => new Promise<string>((resolve, reject) => {
        clock.start(page, () => {
          if (page.online()) {
            resolve('');
          } else {
            reject(new Error('connection timed out'));
          }
        }, page.online() ? 2 * TRAVEL_MS : RELAY_REFUSED_MS);
      }));
    }

    listConnectionStatus() {
      return new Map([...this.urls].map(url => [url, page.online()]));
    }

    // One relay's connection, as far as the app asks it whether it still works.
    async ensureRelay() {
      return {
        connected: page.online(),
        subscribe: (_: unknown, { oneose, onclose }: Omit<Listener, 'onevent'>) => {
          if (page.online()) {
            clock.start(page, () => oneose?.(), 2 * TRAVEL_MS);
          }

          return { close: () => onclose?.() };
        },
      };
    }

    close(urls: string[]) {
      urls.forEach(url => this.urls.delete(url));
      subscriptions.forEach((subscription) => {
        if (subscription.page === page && urls.some(url => subscription.urls.has(url))) {
          end(subscription);
        }
      });
    }
  };

  return {
    // What `page` finds as RTCPeerConnection and as nostr-tools' SimplePool.
    peerFor: (page: Page) => class extends Peer {
      constructor(config?: object) {
        super(page, config);
      }
    },
    poolFor,
    // The relays keep each note this long from now on, for who begins to listen later.
    keepNotes: (ms: number) => {
      keepMs = ms;
    },
    // Looks at each message just before it arrives, until told otherwise.
    watch: (look: Watcher | null) => {
      watcher = look;
    },
    // Every open connection dies at once.
    cut: () => [...peers.values()].filter(peer => peer.path).forEach(peer => peer.die()),
    // A device went on- or offline, or a page is gone.
    changed: () => peers.forEach(peer => peer.check()),
    // The connections made from now on go through the TURN relay, or directly again.
    throughRelay: (on: boolean) => {
      address = on ? 'relay' : 'host';
    },
  };
};

export type Network = ReturnType<typeof createNetwork>;
