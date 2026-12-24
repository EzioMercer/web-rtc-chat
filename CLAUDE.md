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
  features/   Screens, one folder per feature: app, setup, settings, backup, contacts, chat, recording, calls, notes,
              manual, location, language. later/: the windows that aren't in the app's first download.
  core/       Engine code, no React, no Redux; never imports store/, features/, ui/ or hooks/ (lint). chat, contacts,
              settings, webrtc, signaling, nostr, identity, history, backup, tab, worker, crypto, i18n, format, theme,
              storage (the ONLY one that touches browser storage), time (the ONLY one that reads the clock), places,
              map, media, compression, emoji, profile, location, sound. Fetching only in turn/, update/,
              map/fetchMapFile.ts, time/askSource.ts, places/searchPlaces.ts.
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
  sealed with the vault key): the contacts, our key for each contact, device settings, the profile, the map and the
  chats (`core/history`: messages, files, what is unread). Temporary identities
  and the manual connection save nothing. Settings are per device: never synced, never in backups, but for
  `tellSeen` (see Read marks).
- **Keys:** there is no single identity key. Every contact gets its own key pair (`contactKeys`, private halves
  never in Redux): we sign relay notes to them with it, and `Contact.myKey` is its public half.

## These notes

This file holds what every task needs. The rest loads by itself when you read a file it is about: a CLAUDE.md in a
folder says what is in it, `.claude/rules/*.md` how the parts work together (sending, calls, messages, reading,
contacts, storage, languages, styles). Read the one you need first when you plan across folders. Keep them true: change
the note with the code, in the place closest to it, and add to this file only what everyone needs.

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

## Themes and accessibility

- CSS uses only the names of a theme, `sizes.css` and `media.css`: never a colour. WCAG 2.2 AA; everything works by
  keyboard and has a name. The rest is in `.claude/rules/styles.md`.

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
