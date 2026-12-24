// Whether these addresses of theirs belong to the offer/answer of theirs we last applied: each search for a path has a
// name of its own (its ICE "ufrag"), which the addresses found in it carry. False while theirs hasn't been applied yet.
export const fitsDescription = (peer: RTCPeerConnection, candidates: RTCIceCandidateInit[]): boolean => {
  const sdp = peer.remoteDescription?.sdp;

  return sdp !== undefined && candidates.every(({ usernameFragment: name }) => (
    !name || sdp.split(/\r?\n/).includes(`a=ice-ufrag:${name}`)
  ));
};
