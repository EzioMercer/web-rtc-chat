import { describe, expect, it } from 'vitest';
import { fitsDescription } from '../../src/core/webrtc/fitsDescription.ts';

const peerWith = (sdp: string | null) => (
  { remoteDescription: sdp === null ? null : { type: 'offer', sdp } } as unknown as RTCPeerConnection
);

const sdp = ['v=0', 'm=audio 9', 'a=ice-ufrag:AbC+', 'm=video 9', 'a=ice-ufrag:AbC+', ''].join('\r\n');

const address = (usernameFragment?: string | null) => (
  { candidate: 'candidate:1 1 udp 1 10.0.0.1 1 typ host', usernameFragment }
);

describe('fitsDescription', () => {
  it('is true for addresses of the search we know', () => {
    expect(fitsDescription(peerWith(sdp), [address('AbC+'), address('AbC+')])).toBe(true);
  });

  it('is false for those of another search, one that begins the same too', () => {
    expect(fitsDescription(peerWith(sdp), [address('xyz1')])).toBe(false);
    expect(fitsDescription(peerWith(sdp), [address('AbC')])).toBe(false);
    expect(fitsDescription(peerWith(sdp), [address('AbC+'), address('xyz1')])).toBe(false);
  });

  it('is false before their offer or answer', () => {
    expect(fitsDescription(peerWith(null), [address('AbC+')])).toBe(false);
  });

  it('takes one that doesn\'t name its search', () => {
    expect(fitsDescription(peerWith(sdp), [address(), address(null)])).toBe(true);
  });
});
