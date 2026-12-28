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
- They never run on GitHub: it only publishes (the owner's choice).
- Scripts import `playwright`. In the cloud container it is preinstalled outside the project: link it with
  `ln -sfn /opt/node-tools/node_modules/playwright node_modules/playwright` (never run `playwright install`).
  Firefox and WebKit (Safari's engine) are installed too, by the environment's setup script.

## Writing one

- It ends with `await runParts({ 'pair webkit': () => …, 'drawn iphone': () => … })` (`scripts/lib/runParts.mjs`). Each
  part opens its own browsers and needs nothing from the others: they run side by side. Name the test in
  `scripts/lib/covers.mjs` and describe it in `scripts.md`.
- Its checks go through `scripts/report.mjs`, which prints only failures (under their section) and one last line with
  the counts.
- What several tests need is in `scripts/lib/`, one function per file: look there before writing a helper. Mostly:
  `newUser(webkit, 'B', { device, media, … })` opens a browser with a new identity (`openApp`: before the setup screen);
  `connect(a, b)` joins two pages by hand-copied codes, then their chat's key is `manual`; `addContact` with that id
  makes it a saved contact's chat; `run(page, source, arg)` runs code in the page with the store at hand; `dispatch`,
  `sendText`, `messages`, `mute` (what is sent gets lost), `saveHistory` (before a reload), `shot`.
- Wait for what should happen (`waitFor(what, seconds, test)`, or `soon` for a question of its own), never a set time.
  `pause` is only for proving that something does NOT happen, as short as still proves it (what would happen takes a
  few ms between two browsers here: 300 to 500 ms).
- Windows open without animations (`reducedMotion: 'reduce'` in `openApp`): a test about them asks for
  `reducedMotion: 'no-preference'`.
- `await import('/web-rtc-chat/src/core/webrtc/state.ts')` in `page.evaluate` gives the app's own module (e.g. set
  `session.route = SessionRoute.Relay` to test the TURN limit). The build has only the modules whose whole path, or the
  path from `src/` on, is written in a script: never put a path together from pieces.
- The build is the real one but for five things, all in `buildApp.mjs`: those modules, a shorter wait for connection
  addresses, no TURN, a service worker that keeps no files, and components that break when told to (`breakable.mjs`). What tests exactly what ships makes its own
  (`scripts/lib/realBuild.mjs`).
- Use `firefox` / `webkit` from `playwright` to check a feature in other browsers. WebKit's ordinary test contexts have
  no file storage (like Safari's private windows), so the app keeps SQLite's file in IndexedDB there; `openApp` gives
  it a profile of its own (`scripts/newContext.mjs`), so it has one, as on a normal device. `scripts/lib/noFileStorage.mjs`
  takes it away in Chromium.
- `media: true` gives Chromium a fake camera and microphone (2: that many cameras);
  `--use-file-for-fake-audio-capture=x.wav` in `launch.args` makes the microphone play a file.
