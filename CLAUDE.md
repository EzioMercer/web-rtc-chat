# Notes for Claude

A peer-to-peer chat, call and file app that runs only in the browser (React 19 with React Compiler, Redux Toolkit, Vite,
TypeScript), hosted on GitHub Pages at `/web-rtc-chat/`. Browsers connect directly with WebRTC; Nostr relays only carry the
encrypted setup notes; a Cloudflare TURN relay (`worker/`) carries traffic when no direct path exists. README.md
explains the product and its privacy promises; read it before changing anything about what is stored or sent.

## Where things are

One exported function or component per file, named like the file: to find a name, search for the file
(`git ls-files | grep -i pinMessage`). Each folder below has its own CLAUDE.md with the details; it loads when you read
a file there. A feature usually spans `core/` (rules), `store/` (state, thunks) and `features/` (screen).

```
src/
  ui/         Reusable building blocks (Button, Dialog, Menu, TextField, Icon, ...). Look here before writing a new one.
  features/   Screens, one folder per feature: app, setup, settings, backup, contacts, chat, player, search, recording, calls,
              speech, notes, notifications, manual, location, language. later/: the windows that aren't in the app's first download.
  core/       Engine code, no React, no Redux; never imports store/, features/, ui/ or hooks/ (lint). chat, contacts, search,
              settings, webrtc, signaling, nostr, identity, history, backup, tab, worker, crypto, i18n, format, theme,
              storage (the ONLY one that touches browser storage), time (the ONLY one that reads the clock), places,
              map, media, speech, compression, download, emoji, profile, privacy, location, sound, floating. Fetching only
              in turn/, update/, map/fetchMapFile.ts, time/askSource.ts, places/searchPlaces.ts,
              speech/fetchSpeechFile.ts.
  store/      Redux: a folder per slice; thunks/<area>/ for side effects; persistence.ts saves what changes.
  locales/    en.json (the keys' source), one file per language, glossary.md.
  hooks/ utils/ styles/ vendor/
worker/       The Cloudflare TURN worker.
tests/        Vitest: unit/, devices/ (two whole apps talking in one process). scripts/  browser tests (e2e-*.mjs) and generators (make-*.mjs, check-*.mjs).
```

Imports are relative (`../../ui/Button/Button.tsx`), with the file extension.

## Main ideas

- **Start:** `App` → `initApp` thunk → `startLanguage` (the saved language or the device's, its file loaded before
  the first screen) → `claimTab` (a second tab waits) → `startTime` (the world's time asked, see Time) → setup,
  unlock or (no protection) straight in → `loadSavedChats` → `afterUnlock` starts listening on the Nostr mailboxes.
- **When something goes wrong while starting or drawing**, the app says so, never a blank page: a start that fails ends
  in `AppPhase.Failed` (`FailedScreen`), an error while drawing stays in the nearest `PartBoundary` (the list, the open
  chat, its messages, one message, the composer, the call, a window), and what goes wrong before the app's code runs is
  said by index.html's own words (`window.startFailure`). Put a new part or window in a boundary of its own.
- **Connecting to a contact:** `connectContact` creates a session (`store/thunks/session/createSession.ts`), sends a sealed,
  signed offer to the contact's daily mailbox (`core/signaling`, `core/nostr`); `receiveOffer` / `receiveAnswer`
  answer it. Once the data channel opens, `sessionOpened` checks the route (direct or TURN) and starts
  `watchPaths`, which moves to a better path or rescues a broken one.
- **Nothing a user writes is ever stored on a server or relay.** The device may store anything the app needs,
  encrypted with the vault key (`core/identity`, through `core/storage/data.ts`; SQLite's file under its own key
  sealed with the vault key): the contacts, our key for each contact, device settings, the profile, the map, the
  chats (`core/history`: messages, files, what is unread) and what is said in voice messages (`core/speech`). Temporary identities
  and the manual connection save nothing. Settings are per device: never synced, never in backups, but for
  `tellSeen` (see Read marks).
- **Keys:** there is no single identity key. Every contact gets its own key pair (`contactKeys`, private halves
  never in Redux): we sign relay notes to them with it, and `Contact.myKey` is its public half.

## These notes

This file holds what every task needs. The rest loads by itself when you read a file it is about: a CLAUDE.md in a
folder says what is in it, `.claude/rules/*.md` how the parts work together (sending, calls, messages, reading,
contacts, storage, languages, styles, speech). Read the one you need first when you plan across folders. Keep them true: change
the note with the code, in the place closest to it.

Every session pays for what is in this file, so keep it short: only what every task needs goes here. What is about one
folder goes in that folder's CLAUDE.md; how several folders work together, in a rule with `paths:` (without them it
would load every time); how to do something now and then, in a skill. One that grows too long is split the same way, and
nothing is said twice: name the place instead. `tests/unit/projectNotes.test.ts` holds the sizes.

## Performance

Think of it while designing, not after. When two of these are against each other, the earlier one wins:

1. **The screen never freezes.** Work of more than about 50 ms on a slow phone goes to a worker, or in pieces with
   pauses between (keys, hashing, zipping, big lists). Long work (a backup, files) goes on in the background while the
   app is used.
2. **Memory doesn't grow with the size of a file or a chat.** Files are read, encrypted and sent in 1 MB pieces, chats
   page by page, and what comes faster than it is used waits.
3. **Then speed.** Do less before doing it faster: draw only what changed, make a costly thing (an Intl formatter, a
   key) once. Keep something in memory for speed only when measuring shows a gain people feel, and with a limit.
4. **Nothing repeats for ever.** Tries again wait longer each time, one note says many things, and a tab nobody looks at
   does only what it must (messages and calls still come).
5. **A start loads only what the first screen needs**; the rest comes when first used (`core/loading/onDemand.ts`).

Try a new thing with 300 messages, a 100 MB file, a slow phone (the processor slowed 4 times) and a bad connection, and
measure before and after instead of guessing. Limits that tests hold, so they can't slip unnoticed: what is drawn
(`npm run e2e -- performance`), the first download (`scripts/check-size.mjs`, in the build), requests while someone is
away (`connect`), memory during a backup (`backup`) and while a file is sent (`tests/unit/sendFile.test.ts`). A new kind
of cost gets a limit there, counted rather than timed: counts are the same on a busy machine.

## Accessibility

Think of it while designing too: everyone can use everything (WCAG 2.2 AA). Before building, know how it is done by
keyboard alone, what a screen reader says (its name, and what changes by itself), where the focus goes after, and what
is left of it without colour, sound or movement. How we do each is in `.claude/rules/styles.md`.

Try a new thing by keyboard alone, with the browser's text twice as big, higher contrast, animations off and in Arabic,
and run `npm run e2e -- a11y`. Axe finds a missing name, not one that makes no sense: for something new, tell the owner
what to listen to with a real screen reader (VoiceOver, TalkBack, NVDA).

## Browser support and adaptive building blocks

- **Floor:** baseline widely available as of May 2024: Chrome and Edge 125+, Firefox 126+, Safari 17.5+ (iOS 17.5+),
  written out in package.json's `browserslist` (pinned, so it never rises by itself); `vite.config.ts` builds for
  it. Anything newer needs a fallback.
- **What to build with, in this order:** (1) what the browser has: its own elements (`<dialog>`, `popover`,
  `<select>`) and new CSS (`@supports`, `:has()`, …), with our own fallback only for the browsers above that lack it;
  (2) our own components (`ui/`), when the browser has nothing for it; (3) last, a library, or a part of one copied
  and adapted if its licence allows, for what we can't reasonably build ourselves (a map engine, phone number rules),
  loaded only where it is used.
- **One place per check:** when an API is only in some browsers (`appearance: base-select`, `showSaveFilePicker`,
  WebAuthn PRF, a language's Intl data), its check and fallback live in one `ui/` component or one `core/` or
  `utils/` helper, never spread across pages.

## Themes

- CSS uses only the names of a theme, `sizes.css` and `media.css`: never a colour (`.claude/rules/styles.md`).

## Code style (lint enforces most of it: run `npm run lint` and `npm run typecheck`)

- Arrow functions only, one exported function or component per file, named like the file.
- Comments in plain English that say why; no "removed" or history comments.
- Constants and limits go in the area's `config.ts` with a comment.
- The time is `now()` or `stamp()` (`core/time`), never `Date.now()` or `new Date()` (lint enforces it): the device
  clock can be wrong.
- Enums whose numbers are saved or sent (chat, signaling, control, protection, settings, backup records) have their
  values written out: never change one, add new ones at the end. A saved message kind this version doesn't know
  shows as "needs a newer version" and stays saved.
- Saved data: new fields are optional and missing means the default, so old saved data needs no migration.
- Enums, not string-literal unions; number enums by default. String enums only where the value is itself a
  CSS class name or a browser/HTML value (ButtonVariant, IconButtonVariant, MessageAuthor, TrackKind, …). Never
  `const enum` (isolatedModules). Enum values in text (logs, file names) must be turned into words
  (e.g. `CallAction[action]`), and CSS classes picked through a lookup table, never `styles[numericEnum]`.
- Right-to-left (Arabic): CSS says start and end, not left and right (`margin-inline-start`, `inset-inline-end`,
  `text-align: start`, `padding-inline`), so the layout mirrors. Left and right stay only for what never turns:
  centering, videos, a player's timeline. Icons that point a way are in Icon's `DIRECTIONAL`; sideways gestures
  turn with `useRtl`. Text people type gets `dir="auto"`, codes, links and phone numbers `dir="ltr"`.
- State kept in a module (`let` or a Map at the top of a file: live sessions, `memoryFiles`, `historyState`, the
  contacts' keys, live location watches, caches) lives as long as the page, which holds one identity: anything that
  changes the identity (Delete everything, `resetApp`) reloads the page instead of clearing it. Keep it so: don't
  add a way to switch identities without a reload.
- New UI: reuse `ui/` first. Something used by two features belongs in `ui/`, `hooks/` or `utils/`.
- React Compiler (`vite.config.ts`) memoizes inside every component and hook, so nothing is memoized by hand: no
  `useMemo`, `useCallback` or `memo`. One it can't compile stops the build and the dev server's page
  (`panicThreshold`), so none runs unoptimized unnoticed; the message names what to rewrite (some syntax it doesn't read yet: `try` with
  `finally`, `||=`, `import()` inside a component). What it caches is each component's own parts: rows drawn inside
  `.map()` aren't cached one by one, so one row's change draws them all. A row of a long list is a component of its own
  (`MessageRow`), given only simple values, objects that stay the same until they change, and functions that do too:
  then only the changed row draws anything. Follow the rules of React, never silence `react-hooks` lint: an
  effect that runs once with values of its first render takes them through `useEffectEvent`. While drawing, read
  only props, state and hooks: the compiler keeps a call's answer until its arguments change, so anything that
  changes outside React (the clock, a media query, a live connection's stream) comes through a hook that follows it
  (`useNow`, `useToday`, `useHasKeyboard`, `useCallStreams`, `useSyncExternalStore`), never a plain call.
- Git hooks run eslint --fix on the changed files, the type check and the unit tests on commit.
- Two TypeScripts are installed: `typescript-7` checks the types (`npm run typecheck`), `typescript` (6) is only for
  ESLint, whose TypeScript plugin doesn't read version 7 yet (`npx tsc` may be either: don't use it). Once it does,
  drop version 6.

## Testing

- `npm run build` must pass. `npm test` (Vitest, `tests/`, a few seconds, no browser): run it before and after a
  change; when a change of behaviour is meant, change the test with it. What goes between two people is tested there
  too (`tests/devices`), also with the connection breaking at any moment.
- Browser tests are `scripts/e2e-*.mjs`, one per feature: `npm run e2e -- --changed` runs those of the files you changed.
  The `e2e` skill says more and which script checks what: use it before running, changing or adding one.

## Working with the owner

- Simple words, short answers, one step at a time. When they only ask a question, answer it and wait; don't
  start changing code.
- No backward compatibility: there are no users yet, so old saved data, links and app versions may simply break.
  Don't write code that reads old formats or talks to old versions.
- Commit and push on `master` only, as EzioMercer, unsigned, with no Co-Authored-By or other attribution.
- Keep README.md (features, privacy), the legal text (`features/settings/LegalDialog/LEGAL.ts`) and TODO.md true
  when behaviour changes.
