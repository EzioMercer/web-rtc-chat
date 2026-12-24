---
name: e2e
description: The browser tests (scripts/e2e-*.mjs) - how to run them, which one checks which part of the app, and how to write one. Use before running, changing or adding a browser test.
---

# Browser tests

`scripts/e2e-<feature>.mjs`, one per feature. What each checks: `scripts.md` beside this file (search it for the part
you changed).

## Running them

- `npm run e2e -- pin reply`: those with these words in their names; `npm run e2e -- --changed`: those that check the
  files changed since origin/master (`scripts/lib/covers.mjs` says which test checks which folder); `npm run e2e`: all,
  after a change to connections, saving or the store. The other options are at the top of `scripts/e2e.mjs`.
- It makes the tests' own build (`scripts/lib/buildApp.mjs`, in `dist-e2e`, only when something changed), runs several
  parts at once and ends with a table: checks and seconds of each script. A part that failed is run once more, alone:
  one that passes only then is named, and is a finding too (something in it depends on how busy the machine is).
- `ONLY='drawn iphone' npm run e2e -- pin` runs only the parts with these words in their names (`--list` shows them);
  `VERBOSE=1` prints every check, not only the failures; `--shots=folder` keeps screenshots.
- By hand, for a closer look: `npm run e2e -- --serve`, then `node scripts/e2e-pin.mjs`. Both take another port from
  `PORT`, so each copy of the project can have its own at the same time.
- On GitHub they run after each push to master, on several machines (`.github/workflows/e2e.yml`).
- Scripts import `playwright`. In the cloud container it is preinstalled outside the project: link it with
  `ln -sfn /opt/node-tools/node_modules/playwright node_modules/playwright` (never run `playwright install`).
  Firefox and WebKit (Safari's engine) are installed too, by the environment's setup script.

## Writing one

- It ends with `await runParts({ 'pair webkit': () => …, 'drawn iphone': () => … })` (`scripts/lib/runParts.mjs`). Each
  part opens its own browsers and needs nothing from the others: they run side by side. Name the test in
  `scripts/lib/covers.mjs` and describe it in `scripts.md`.
- Its checks go through `scripts/report.mjs`, which prints only failures (under their section) and one last line with
  the counts.
- `await import('/web-rtc-chat/src/core/webrtc/state.ts')` in `page.evaluate` gives the app's own module (e.g. set
  `session.route = SessionRoute.Relay` to test the TURN limit). The build has only the modules whose whole path, or the
  path from `src/` on, is written in a script: never put a path together from pieces.
- The build is the real one but for four things, all in `buildApp.mjs`: those modules, a shorter wait for connection
  addresses, no TURN, and a service worker that keeps no files. What tests exactly what ships makes its own
  (`scripts/lib/realBuild.mjs`).
- Use `firefox` / `webkit` from `playwright` to check a feature in other browsers. WebKit's ordinary test contexts have
  no file storage (like Safari's private windows), so the app saves in IndexedDB there: a test that needs SQLite, as on
  a normal device, opens its windows through `scripts/newContext.mjs`.
- `--use-fake-device-for-media-stream` and `--use-file-for-fake-audio-capture=x.wav`: a fake camera and microphone.
