---
paths:
  - "src/core/webrtc/**"
  - "src/features/calls/**"
  - "src/store/call/**"
  - "src/store/thunks/call/**"
  - "src/store/thunks/move/**"
---

# Calls and their route

- **Moving a call off TURN** (`store/thunks/move`): during a call, a direct path isn't searched on the call's own
  connection (it could drop the call). The impolite side opens a second, direct-only connection (`createMoveLink`),
  tests it, then the call's tracks, control channel and remote stream move to it (`swapLink`; the session object
  stays, so code that reads `session.peer` follows). The old connection stays idle for a while to go back to
  (`moveBack`). `wirePeer` handles both connections' events: only `session.peer` acts on the session.
- **Calls** use media tracks on the same connection; call control (`invite`, `accept`, `state`, `echo`, …) goes
  over the control channel and is handled in `store/thunks/call/receiveCallSignal.ts`. Switching cameras replaces
  the track on the senders (`replaceCamera`, no new offer); turning the camera on in an audio call or after an
  audio-only answer (`startCamera`) adds a track, which sends a new offer. `call.cam` is our camera on and sent,
  `remoteCam` theirs (their call state; at first what the call's kind says); an audio call shows as a video one while
  either camera or screen is shown.
- **Route shown** (`checkRoute`): through TURN if either end of the selected path is the relay. Their relay address
  can look ordinary to us ("prflx"), so each side tells the other about its own end (`ControlType.Route`). The chat
  header shows it as the Connection log button's icon (link or cloud).
- **Echo guard:** the side that hears its own voice back (`useEchoDetector`) sends `echo`; the other side is asked
  (`EchoPrompt`) and its `useEchoGuard` turns the microphone off while they talk. Both only read
  `getStats()` levels: no Web Audio during calls (it breaks phones' echo filters).
