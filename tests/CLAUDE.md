# Unit tests

- `npm test` (Vitest, `tests/unit/`, a few seconds, no browser): what isn't screens or connections, e.g.
  `parseControl` (batches, file offers too) and `parseFileStart` against odd and hostile messages, batches (what goes
  together, their size, confirmed once and only when saved), `historySaver` (waiting or at once), the chat reducers (the
  waiting list, confirmations, waiting however long, markers, live stops, replies and their parts (`parsePart`,
  `fitsPart`, `trimPart`), edits (`makeEdit`, `applyEdit`, `movePart`, `messageEdited`, versions, the box while
  editing), the text being written per chat, unread, every message at the end),
  the clock (`pickAnswer`, `now`, `watchClock`, `readTime`), unsure times settled (`settledTimes`, `keptInOrder`),
  `clockOffText`, and what a save writes (`planMessageWrites`,
  `sameStored`, `chatInfoData`, `needsCare`), pages (`mergeRows`, gap marks in the reducers), `firstWeekday`,
  `periodStart` / `periodAfter` (clock changes), `fileIndex`, the address search (`parsePlaces`, `roughArea`,
  `searchPlaces`' requests, gap and memory, `Format.distance`), the lists (`findLinks`, `shelfOf`, `chatShelves`) and
  `shortFileName`, forwarding (`canForward`, `marksForwarded`, the mark kept and saved), copied messages (`copyText`,
  `stampWithZone`, `pickToggled`), the chat list's order (`newestAt`, `chatList`), what selected chats offer
  (`contactActions`) and selecting them (`chatPickToggled`, one selection at a time), pins (`pinReach`, the menu, the
  reducers, `pinnedMessages`, `parseControl` and the confirmations, `keepPins`), reactions (`isEmoji`, `canReact`,
  `parseControl`, the reducers and confirmations, `needsCare`, backups), read marks (`parseControl`, the
  reducers, what is told and when, telling off and on again, saving), the emoji grid (the list and its words,
  `searchEmoji`, `drawableEmojis`), the profile's hidden parts
  (`shownProfile`, `parseProfile`, `restoredProfile`), Notes (`isSavedChat`, `reachOf`, the menu and marks, what is added
  done at once, forwarding in and out, never a connection), the themes (the same names in each, only names used in the
  CSS, contrast at least 4.5 for text, 7 with higher contrast, 3 for icons and edges, the real map's labels too) and
  which one is shown (`lookFor`, `motionFor`, `index.html`'s script), animations all
  stopping when off, where arrows go (`nextByArrow`) and menus open (`placeMenu`), which messages are said
  (`arrivedSince`). Run it before and after a
  change; when a change of behaviour is meant, change the test with it. Commits and the deploy run it too.
- Files that don't use `vi.mock` share the modules they load (`vitest.config.ts`): put back what you change in one
  (`vi.unstubAllEnvs`, `vi.useRealTimers`, `sessions.clear()`).
