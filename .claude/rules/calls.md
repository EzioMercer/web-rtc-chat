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
- **A call goes on whichever chat is open:** its sound (`CallSound`) is never drawn in a chat, so it has no gap when
  chats change, and every video is muted (`MediaVideo`; the voice is `MediaSound`'s): keep it so, or they are heard
  twice. What is seen comes and goes: `CallPanel` in the call's own chat, elsewhere the bar (`CallBanner`) and
  `SmallVideo` (`call.smallClosed`: closed, until the call's chat is opened again).
- **The floating window** (`openFloating`, `call.floating`) takes the place of `SmallVideo`, and goes with the call.
  Where the browser floats only a `<video>`, that is one of its own that `FloatingCall` keeps for the whole call: one in
  a chat would close the window as it goes. What happens in a click must reach `openFloat` without waiting before it, or
  the browser refuses.
- **Video nobody looks at** isn't sent: once their video has been out of sight for `AWAY_MS` (`useAway`: the app hidden
  and no floating window, or another chat open with the small video closed), `tellWatching` sends `CallAction.Watch`
  (`videoWanted`: never in a call without video of theirs, only with `settings.pauseUnseenVideo`), and again as soon as
  it is back. The sender keeps it in `session.unwatched`, and `tuneSenders` turns the video senders' `active` off or on
  (no new offer; also those of a move's other connection). It runs after every offer/answer, so whatever is turned on
  meanwhile stays unsent. Voice is never touched. Nothing tells the sender, not even their connection log: keep it so.
- **Rescue** (`rescuePath`, `receivePath`): an open connection that lost its network path looks for a new one through
  the relays, on the same connection. The change of network that broke it usually left the relays' own connections dead
  too, without the browser knowing: they are tested first (`renewRelays`), a request no relay took goes again every
  `RESCUE_RETRY_MS`, and both sides send the addresses they have at once, later ones after (`relayCandidate`). Theirs
  that come before their offer or answer, or from another search (`fitsDescription`), wait for it.
- **Route shown** (`checkRoute`): through TURN if either end of the selected path is the relay. Their relay address
  can look ordinary to us ("prflx"), so each side tells the other about its own end (`ControlType.Route`). The chat
  header shows it as the Connection log button's icon (link or cloud).
- **Echo guard:** the side that hears its own voice back (`useEchoDetector`) sends `echo`; the other side is asked
  (`EchoPrompt`) and its `useEchoGuard` turns the microphone off while they talk. Both only read
  `getStats()` levels: no Web Audio during calls (it breaks phones' echo filters).
