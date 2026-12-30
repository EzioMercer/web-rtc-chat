# Tests without a browser

- `npm test` (Vitest, `tests/unit/`, a few seconds, no browser): what isn't screens or connections, e.g.
  `parseControl` (batches, file offers too) and `parseFileStart` against odd and hostile messages, batches (what goes
  together, their size, confirmed once and only when saved), `historySaver` (waiting or at once), the chat reducers (the
  waiting list, confirmations, waiting however long, markers, live stops, replies and their parts (`parsePart`,
  `fitsPart`, `trimPart`), edits (`makeEdit`, `applyEdit`, `movePart`, `messageEdited`, versions, the box while
  editing), the text being written per chat, unread, every message at the end),
  the clock (`pickAnswer`, `now`, `watchClock`, `readTime`), unsure times settled (`settledTimes`, `keptInOrder`),
  `clockOffText`, and what a save writes (`planMessageWrites`,
  `sameStored`, `chatInfoData`, `needsCare`), pages (`mergeRows`, gap marks in the reducers), `firstWeekday`,
  `periodStart` / `periodAfter` (clock changes), `fileIndex`, `fingerprints` (each worked out once), `removeLostContent`,
  `sendFile` (what goes over the wire), `savedFile` (a big one played: its parts, from the real public/sw.js that
  helpers/startWorker runs), `downloadFile` (one piece in memory at a time, its name), `fileOps` (files kept open, still deleted), `fileStore` (when its worker starts), `openIdbFile` (saved, undone), the passphrase's key (never
  changing, the worker failing), scanning (`scanArea`, invite codes read at that size, `loadQrReader`), the address search (`parsePlaces`, `roughArea`,
  `searchPlaces`' requests, gap and memory, `Format.distance`), the lists (`findLinks`, `shelvesOf`, `chatShelves`) and
  `shortFileName`, photos sent smaller (`smallerPhotos`: which are, `isMoving`, the offer, what a closed app leaves) and
  videos (`smallerVideos`: which are, `planVideo`, `cutPieces`), a worker telling the page things (`askWorker`),
  forwarding (`canForward`, `marksForwarded`, the mark kept and saved), copied messages (`copyText`,
  `stampWithZone`, `pickToggled`), the chat list's order (`newestAt`, `chatList`), what selected chats offer
  (`contactActions`) and selecting them (`chatPickToggled`, one selection at a time), pins (`pinReach`, the menu, the
  reducers, `pinnedMessages`, `parseControl` and the confirmations, `keepPins`), reactions (`isEmoji`, `canReact`,
  `parseControl`, the reducers and confirmations, `needsCare`, backups), the backup file (`backupFormat`: its order, cut
  or damaged at every record), what is still to come of one (`fileIndex`, `restores`), read marks (`parseControl`, the
  reducers, what is told and when, telling off and on again, saving), the emoji grid (the list and its words,
  `searchEmoji`, `drawableEmojis`), who may (`hiddenProfile`: the profile's hidden parts, `shownProfile`, `parseProfile`,
  exceptions, what a restore takes of them), Notes (`isSavedChat`, `reachOf`, the menu and marks, what is added
  done at once, forwarding in and out, never a connection), the themes (the same names in each, only names used in the
  CSS, contrast at least 4.5 for text, 7 with higher contrast, 3 for icons and edges, the real map's labels too) and
  which one is shown (`lookFor`, `motionFor`, `index.html`'s script), animations all
  stopping when off, where arrows go (`nextByArrow`) and menus open (`placeMenu`), which messages are said
  (`arrivedSince`), what a failure says and that its report has nothing private (`failureOf`, `failureReport`), when a new version is said (`findUpdate`), files loaded when needed (`onDemand`), the size of these
  notes (`projectNotes`), searching (`search`: `wordsIn`, `searchMatch`, `foundAs`, `litOf`; `points`: what comes first), speech as text (`speech`: words and
  their time, which model, language and how many workers), going back (`backLayers`). Run it before and after a
  change; when a change of behaviour is meant, change the test with it. Commits and the deploy run it too.
- Files that don't use `vi.mock` share the modules they load (`vitest.config.ts`): put back what you change in one
  (`vi.unstubAllEnvs`, `vi.useRealTimers`, `sessions.clear()`).
- **Two devices** (`tests/devices/`, also in `npm test`): whole apps without their screens (`harness/app.ts`: the store
  and the thunks), each with its own modules, storage and network, in one process, in a time of their own (nothing waits
  for real) and always the same way for the same seed. `createPair()` gives two that know each other: `anna.do(app =>
  app.sendMessage(anna.chat, 'Hi'))` does what a screen would, `finish` waits for it, `pair.eventually(what, done)` lets
  time pass, `reload`, `close` (killed: what wasn't written is lost), `goOffline`, `pair.breakAt` (the connection dies
  right before or after one message arrives), `network.watch` (sees and may lose every message),
  `network.keepNotes` (the relays keep notes for who listens later). What they save goes through the app's own workers
  and the real SQLite (`createWorkers`), kept in a stand-in for IndexedDB, as in private windows. Tests of what goes
  between two people belong here: every kind of change at every awkward moment (`changes`: a new kind gets an entry
  there), files that break anywhere (`files`), photos and videos
  sent before their smaller copy is made (`smaller`; `drawIn` and `filmIn` say how long that takes, and whether a video
  breaks on the way: `standins/startVideoWorker` takes the encoder's place), what waits, Delete chat, blocking, live locations and read marks
  (`chats`), letting contacts delete our messages (`letDelete`: heard, refused, turned off meanwhile, only one, all but one), backups through the app's own functions (`backup`: used while one is made or its files come, damaged and cut
  anywhere, stopped, a full device), the saved data itself (`saving`: a full device, the app killed, lost), searching it (`searching`; its list of words asked directly: `words`, and with what is said in files: `spoken`), what is deleted leaving its file (`wiping`), that two contacts find each other again wherever the swap of their mailbox secret
  broke (`reaching`).
- `random`: two people do random things while connections break and apps close, and their chats must agree in the end
  (`harness/disagreements.ts` says what that means). A few short runs each time; after a change of how things are sent or
  saved, many long ones: `SEEDS=1-200 STEPS=1000 npx vitest run --project devices random`. A failure names its seed and
  what was done before it; the same seed does the same again.
