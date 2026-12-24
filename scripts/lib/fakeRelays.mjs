// The Nostr relays, played by the test: every relay the app connects to (src/core/nostr/config.ts' RELAYS) is answered
// here instead of on the internet, for all browser windows it is attached to, so a test decides what goes wrong. Like
// the real ones it hands a note to everyone listening on its mailbox and, unless `keep` is 0, keeps it for a while
// (seconds; strfry, the most common relay program, keeps such notes for 5 minutes, newest first). The context must
// block service workers.
const isRelay = url => url.protocol === 'wss:';

export const fakeRelays = ({ keep = 300 } = {}) => {
  const links = new Set();
  const kept = new Map();
  const log = [];
  // `down`: relays that take no connection (it closes at once, without the error a browser would tell of).
  // `ahead`: ms their clock is ahead of ours, for a test that moves the clocks.
  const state = { keep, down: new Set(), ahead: 0 };

  const now = () => Date.now() + state.ahead;

  const matches = (filter, event) => filter['#p']?.includes(event.tags.find(tag => tag[0] === 'p')?.[1])
    && event.created_at >= (filter.since ?? 0);

  const attach = (context, who) => context.routeWebSocket(isRelay, (ws) => {
    const url = ws.url();
    const link = { who, url, ws, subs: new Map(), dead: false };

    const note = (type, more) => log.push({ at: performance.now(), who, url, type, ...more });

    const send = message => !link.dead && ws.send(JSON.stringify(message));

    if (state.down.has(url)) {
      note('refused');
      ws.close();

      return;
    }

    link.send = send;
    links.add(link);
    note('open');
    ws.onClose(() => links.delete(link));
    ws.onMessage((text) => {
      const [type, id, filter] = JSON.parse(text);

      if (link.dead) {
        note('lost');

        return;
      }

      if (type === 'CLOSE') {
        link.subs.delete(id);
      } else if (type === 'REQ') {
        const isPing = id.startsWith('<forced-ping>');

        note(isPing ? 'ping' : 'subscribe', { mailboxes: filter['#p'] });

        if (!isPing) {
          link.subs.set(id, filter);
          (kept.get(url) ?? [])
            .filter(({ at, event }) => now() - at < state.keep * 1000 && matches(filter, event))
            .reverse()
            .forEach(({ event }) => send(['EVENT', id, event]));
        }

        send(['EOSE', id]);
      } else if (type === 'EVENT') {
        const event = id;

        note('note', { to: event.tags[0][1] });
        kept.set(url, [...(kept.get(url) ?? []), { at: now(), event }]);
        send(['OK', event.id, true, '']);
        links.forEach(other => other.url === url && other.subs.forEach((wanted, sub) => (
          matches(wanted, event) && other.send(['EVENT', sub, event])
        )));
      }
    });
  });

  return {
    attach,
    state,
    // What `who` did on the relays since the mark `from` (see mark), of one type if given.
    done: (who, from = 0, type) => log.slice(from).filter(entry => entry.who === who && (!type || entry.type === type)),
    mark: () => log.length,
    // The open connections of `who` go dead without a word, as after a change of network: what is sent is lost.
    silence: (who, urls) => links.forEach((link) => {
      if (link.who === who && (!urls || urls.includes(link.url))) {
        link.dead = true;
      }
    }),
    // The relays `who` has a working connection to.
    connected: who => [...new Set([...links].filter(link => link.who === who && !link.dead).map(link => link.url))],
  };
};
