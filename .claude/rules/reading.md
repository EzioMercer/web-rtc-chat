---
paths:
  - "src/core/time/**"
  - "src/core/history/**"
  - "src/store/chat/**"
  - "src/store/thunks/pages/**"
  - "src/store/thunks/seen/**"
  - "src/store/thunks/time/**"
  - "src/features/chat/MessageList/**"
  - "src/features/chat/MessageRow/**"
---

# Order, unread, read marks, pages

- **Order and time** (`core/time`, `pushMessage`): every message joins its chat at the end, ours when written,
  theirs when it arrives, with `stamp()`'s time, never before the one above it (a time stamped earlier stays in
  `unsure.at`); nobody's clock decides the order and nothing carries a time across. `now()` is the world's time:
  `checkTime` asks `TIME_SOURCES` (Cloudflare's trace, jsDelivr's Date header through Fastly, G-Core and Cloudflare,
  timeapi.io) at once and takes the fastest that agree (`pickAnswer`), at start, back online, when `watchClock` sees
  the device clock jump (also after a sleep), every `RECHECK_MS`; then it is kept with the stopwatch. The
  difference to the device clock is saved in kv (`clock`, `saveClock`: only while an identity is saved, so the setup
  screen, temporary identities and Delete everything leave nothing), the last world time known in the data
  (`ValueName.Clock`).
  While the world's time isn't known a stamp is `Unsure` (its page, stopwatch time, `low`: the last world time
  known) and the message waits (`needsCare`); once it is known, `settleTimes` / `settledTimes` give each its time:
  exact from the stopwatch on the same page with no jump since, otherwise boxed between the world times and its
  neighbours (`keptInOrder`: one written a year ahead goes back to its day). So a chat's times only go forward, and
  the day labels show wherever the day changes (`listMarks`). `app.clockOff` and `ClockNotice` say when the device
  clock is more than `CLOCK_OFF_WARN_MS` off. Time zones are untouched: only the UTC number is the world's.
- **Unread** (`Unread` in `core/chat/types.ts`): per chat, `from` (their first message not seen) and `dot` (marked
  as unread by hand). The count is worked out from the chat (`unreadCount`), never saved; `from` and `dot` are saved in
  the chat's record with the waiting list. `unreadArrived` sets `from` when theirs comes and there is none; deleting it
  moves `from` to the next. A message is seen only once it has been on screen (`useSeenOnScreen`: at least
  `SEEN_SHARE` of it, or of the list for a tall one, the chat open and the tab visible; looked at as the list changes,
  scrolls, resizes or the tab is shown, `SEEN_LOOK_MS` apart), whatever was opened or scrolled: `seeMessages` /
  `messagesSeen` move `from` past the newest one on screen (`seeUpTo`). So the ones below the screen stay unread
  (a new one at the end of the newest stretch scrolls the list to it: useChatPages). Opening (`selectConversation`) takes only the dot away (`chatOpened`); it and coming back to the tab
  (`seeConversation`) put the "Unread messages" line (`ui.unreadLine`, not saved) above `from`. Mark as read takes a
  list (`markChatsRead`, `chatsRead`): one chat from its menu, every unread one from the sidebar (`markAllChatsRead`).
- **Read marks** (`SeenMark`, `Chat.telling`, `store/thunks/seen`): each message on its own, never "up to here".
  Theirs seen here (`seeUpTo`, as `from` moves) go on the chat's `telling` list with `messagesSeen` / `chatsRead`'s
  `tell`, sent at once (`tellSince`) and by `sendPending` until confirmed (`ControlType.Seen`, a kept signal: ids in
  their terms, at most `MAX_SEEN_IDS` in one); nothing to a blocked contact until unblocked. It alone never makes the
  app connect. `receiveSeen` (the messages loaded first) marks ours `seen` (`peerSaw`: not a marker), a green ✓✓ once
  delivered (`metaFor`). A contact who may not see it (`Permission.ReadMarks`, see privacy.md; all may by default):
  `tell` leaves them out, so what is seen meanwhile is never on the list and never told, and what still waited there
  goes when it is chosen (`stopTelling`); nothing tells them, and theirs still shows. `telling` is saved in the chat's
  record, not in backups; `seen` with its message, so also in backups; so is the choice for everyone
  (`BackupInfo.tellSeen`: a restore only ever turns it off). Delete chat clears both. A message's `at` is
  ms since 1970 (UTC), shown in the device's time zone; the list puts each day's messages in a group with its label
  (`listMarks`, `formatDay`, `useToday`), which sticks at the top only while its day is in view.
- **Pages** (`Chat.gaps`, `store/thunks/pages`): a chat is loaded in parts. At unlock `loadHistory` reads each
  chat's last `PAGE_MESSAGES` (from its first unread on, if older) and each message on its waiting list. The loaded
  messages are in the chat's order, in stretches with nothing saved between them; `gaps` lists the loaded messages
  with unloaded ones right before them (a stretch's start), so the newest stretch always reaches the end. Reads go
  through `readSaved` (in the saver's queue) and `mergeRows`, which never brings back one deleted but not yet written
  (`positions` knows it) and lets what is loaded win. `pushMessage` adds at the end; `removeMessage` moves
  one to the next message. MessageList shows one stretch (`useChatPages`): `loadOlder` / `loadNewer` a screen before
  its ends, the scroll kept by hand (`overflow-anchor: none`; at the end of the newest stretch it stays at the end
  whatever grows in the list or takes its room, and scrolled up the first message in view stays put:
  `settle`, `holdInView`), `loadAround` for a message gone to (a reply's quote, a
  date: `findDay`), and a button back to the newest. Code that needs a message that may not be loaded asks
  `loadMessages` first (a repeated copy, a reply's original, a deleted message's replies); code that needs a whole
  chat reads the saved data (`readChat`, `scanChats`, `chatPeriods`, `chatSpan`), never `Chat.messages`. A temporary
  identity keeps all of a chat in memory and has no gaps.
