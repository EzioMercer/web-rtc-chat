// Network paths a test can break: every address of the other side a page gets is replaced with one of ours that passes
// the packets on, both ways, until they are broken. As when a device changes its network: the addresses both sides know
// lead nowhere from then on, without a word, and only a new search for a path (with new addresses) finds one.
import { createSocket } from 'node:dgram';

// In the page: the addresses in what the other side sent, swapped before the browser sees them.
const SWAP = `(() => {
  const line = async (text) => {
    const parts = text.split(' ');

    // candidate:… component protocol priority address port typ …
    if (!/candidate:/.test(parts[0]) || parts[2].toLowerCase() !== 'udp' || !/^[\\d.]+$/.test(parts[4])) {
      return /candidate:/.test(parts[0]) ? null : text;
    }

    parts[5] = String(await window.e2ePassOn(parts[4], Number(parts[5])));

    return parts.join(' ');
  };

  const all = async sdp => (
    (await Promise.all(sdp.split('\\r\\n').map(line))).filter(text => text !== null).join('\\r\\n')
  );
  const proto = RTCPeerConnection.prototype;
  const { setRemoteDescription, addIceCandidate } = proto;

  proto.setRemoteDescription = async function (description) {
    return setRemoteDescription.call(this, { type: description.type, sdp: await all(description.sdp) });
  };

  proto.addIceCandidate = async function (candidate) {
    const swapped = candidate?.candidate ? await line(candidate.candidate) : '';

    return swapped === null
      ? undefined
      : addIceCandidate.call(this, candidate && { ...(candidate.toJSON?.() ?? candidate), candidate: swapped });
  };
})();`;

export const breakablePath = () => {
  let sockets = [];
  const ports = new Map();

  const newSocket = (address) => {
    const socket = createSocket('udp4');

    sockets.push(socket);
    socket.bind(0, address);

    return socket;
  };

  // A port of ours that stands for address:port. As behind a router, each port that writes to it is seen there under an
  // address of its own: a browser can write from two at once (one of a search it gave up), and seen as one, the other
  // side would stay with the wrong one.
  const passOn = (address, port) => {
    const name = `${address}:${port}`;

    ports.set(name, ports.get(name) ?? new Promise((resolve, reject) => {
      const socket = newSocket(address);
      const senders = new Map();

      socket.on('error', reject);
      socket.on('listening', () => resolve(socket.address().port));
      socket.on('message', (packet, from) => {
        const sender = `${from.address}:${from.port}`;

        if (socket.broken) {
          return;
        }

        if (!senders.has(sender)) {
          const seen = newSocket(address);

          seen.on('message', answer => socket.broken || socket.send(answer, from.port, from.address));
          senders.set(sender, seen);
        }

        senders.get(sender).send(packet, port, address);
      });
    }));

    return ports.get(name);
  };

  return {
    attach: async (context) => {
      await context.exposeFunction('e2ePassOn', passOn);
      await context.addInitScript(SWAP);
    },
    // Every path used or known until now leads nowhere.
    breakPaths: () => {
      sockets.forEach((socket) => {
        socket.broken = true;
      });
      ports.clear();
    },
    close: () => {
      sockets.forEach(socket => socket.close());
      sockets = [];
    },
  };
};
