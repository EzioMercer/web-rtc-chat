# features/player

The player for video and sound files, in their message and in a tab of their own. It isn't in the app's first download:
`playerFile` (onDemand) loads parts.ts once a chat shows one. Voice and round video messages have their own, in
features/recording.

- **What is drawn:** VideoPlayer, SoundPlayer; both of Timeline, PlayerTime, VolumeControl (in the menu where narrow),
  PlayerMenu (speed, mute, the browser's small window: canFloat, toggleFloat). PlayerPage: one alone in its tab.
- **The `<video>` or `<audio>` is the only place that knows how it plays.** useMediaValue reads one simple value of it
  and draws anew when that changes; usePosition is the moment, at every frame of the screen while it plays. What is
  done to it is a small function of its own (togglePlay, jumpTo, jumpBy, setVolume, setSpeed, toggleMuted), as React
  Compiler lets no component write to it. soundLevel: how loud the last one was set, for the next.
- **FramePreview** is a second, muted `<video>` of the same address that goes to the moment pointed at (keepAt: one
  frame drawn before it goes to the next), so only the pieces around it are read. Tests tell it by `aria-hidden`.
- **Full screen** is the browser's (hooks/useFullScreen), or where it has none (iPhone) the same element over the app's
  window, as a popover, without leaving its place (useTopLayer): moved, it would stop.
- **In a tab** (playInTab): this page draws into it, so it plays only as long as the app is open; reloaded, it is drawn
  again. Anything here may stand in another window: take `ownerDocument` and its `defaultView`, never `document` or
  `window`. One read piece by piece needs a page of our origin at its address: public/sw.js gives an empty one.
- **Keys** (usePlayerKeys) go by their place on the keyboard (`e.code`). Up and down belong to the chat's messages
  unless it fills the screen.
- **Presses in it are its own:** `data-player` keeps the message's menu and reactions away (isOnControl).
- Its colours are `--media-*` over a picture, in every theme.

`npm run e2e -- player` checks it and draws every state (`--shots`).
