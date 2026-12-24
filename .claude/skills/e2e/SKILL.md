---
name: e2e
description: The browser tests (scripts/e2e-*.mjs) - how to run them, which one checks which part of the app, and how to write one. Use before running, changing or adding a browser test.
---

# Browser tests

`scripts/e2e-<feature>.mjs`, one per feature. What each checks: `scripts.md` beside this file (search it for the part
you changed). Run those of the part you changed, and all of them after a change to connections, saving or the store.

- They test the app at port 5173, or the one in `PORT` (`scripts/lib/address.mjs`): each copy of the project can have its
  own server and tests at the same time.
- The e2e scripts print through `scripts/report.mjs`: only failures (under their section) and one last line with the
  counts. `VERBOSE=1 node scripts/e2e-….mjs` prints every check and note.
- Scripts import `playwright`. In the cloud container it is preinstalled outside the project: link it with
  `ln -sfn /opt/node-tools/node_modules/playwright node_modules/playwright` (never run `playwright install`).
  Firefox and WebKit (Safari's engine) are installed too, by the environment's setup script: use `firefox` /
  `webkit` from `playwright` to check a feature in other browsers. WebKit's ordinary test contexts have no file
  storage (like Safari's private windows), so the app saves in IndexedDB there: a test that needs SQLite, as on a
  normal device, opens its windows through `scripts/newContext.mjs`.
- Tricks: `--use-fake-device-for-media-stream` and `--use-file-for-fake-audio-capture=x.wav` for a fake
  camera/microphone; in the dev server, `await import('/web-rtc-chat/src/core/webrtc/state.ts')` from
  `page.evaluate` reaches the live sessions (e.g. set `session.route = SessionRoute.Relay` to test the TURN limit).
