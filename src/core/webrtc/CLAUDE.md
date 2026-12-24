# core/webrtc

sessions (state.ts holds the live RTCPeerConnections; features never import it, they ask through helpers here:
callAudioLevels, connectionStats, remoteStreamOf, localCallStream, overRelayLimitFor, logToSession), data channels,
files, routes, parseControl (every control message from the other side is checked here once, before anything reads it;
unknown fields dropped; a file's offer, `FileOffer`, with its note: parseNote), parseFileStart (a file channel's first
message), awaitedFiles (their files offered, their channel not come yet), config.ts (all timeouts and limits,
TURN_FILE_LIMIT, MAX_CONTROL_CHARS, MARKER_KEEP_MS), echoConfig.ts
