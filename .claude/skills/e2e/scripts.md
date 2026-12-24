# What each browser test checks

- `scripts/e2e-media.mjs`: two browsers connect by hand-copied codes and test voice/video messages (held, by a click, by
  keyboard, from the paper clip), the TURN
  limit, zipped files and echo detection with the guard. It imports the app's modules in the page, so it needs the dev server:
  `VITE_TURN_URL= npx vite --port 5173 --strictPort &` then `node scripts/e2e-media.mjs`.
- `scripts/e2e-backup.mjs` (same dev server): saved chats, backups and restores in Chromium, Firefox and WebKit
  (also across them), errors, name clashes, protection changes, one tab, a 1 GB backup's memory use, and each file
  once in a backup with the saved map ticked or not, restored into SQLite and IndexedDB (`ONLY=once`: only that).
  Restart the dev server after editing files: a reloaded module is a second copy, and the test would talk to that.
- `scripts/e2e-batches.mjs` (same dev server): batches between Chromium and Chromium and WebKit: a text in one of its
  own, confirmed once and only when saved (not while the save goes on, nor when it fails: then sent again, there
  once), five different changes lost on the way going again in one batch with one answer, two messages deleted
  together in one, our own text saved at once.
- `scripts/e2e-a11y.mjs` (same dev server): in Chromium, Firefox and WebKit: by keyboard the messages, menus, emoji grid
  and calendar, and where the focus is after each; what is said by itself (messages, notes, calls), the chat list's and
  messages' names, a field's error; every screen checked by axe-core (WCAG 2.2 A and AA, best practices), its colours in
  all four themes (AAA with higher contrast); a phone's messages taking no focus; `ONLY=keyboard`, `spoken` or `screens`
  runs one part, `ENGINE=chromium` (or firefox, webkit) one browser; pass a folder to get screenshots.
- `scripts/e2e-camera.mjs` (same dev server): an audio call with each camera turned on and off; a video call
  answered with audio only, then the camera turned on;
  switching between two (fake) cameras; the small picture moved and swapped, and full screen, by keyboard; the route shown from the other side's word about its end of the path.
- `scripts/e2e-move.mjs` (same dev server): a call moves to a new connection, goes back when it breaks, and stays when
  the test fails.
- `scripts/e2e-profile.mjs` (same dev server): in Chromium, Firefox and WebKit pictures made, moods checked (one
  emoji, the emoji form added) and chosen (the square opening the emoji grid, a tap choosing and closing it, Escape
  closing only it, the search, Remove mood, text or two emojis not chosen, one typed with a skin tone chosen), names,
  phone numbers checked (mobile only, cut at their country's length), saved and spaced, birthdays checked (with or
  without the year), the country guessed and searched, backups; two browsers swap, change and remove profiles, and
  keep them after a reload; a contact added without a name shows theirs, ours for them wins, and clearing it brings
  theirs back; parts set to Nobody in Privacy removed on the other side (also when hidden while it was away), Escape
  closing only the choice, back when set to My contacts, kept after a reload and in backups.
- `scripts/e2e-real-relays.mjs` (built app, `npx vite preview --port 4173`, real relays): Chromium adds Firefox and
  WebKit with invites, checks safety codes, one saved key per contact and a reconnect after reload.
- `scripts/e2e-location.mjs` (same dev server): a one-time and a live location between Chromium and Chromium and
  WebKit (start confirmed, moves without confirmation, stop confirmed; a late move, a move with a text's id and a start
  that already ended), one until stopped (runs on with each move, no time left), nothing left waiting after, theirs
  deleted never coming back once the marker is gone, an old live one more than 50 messages back still getting its stop
  from the waiting list, then every bubble and both share
  windows drawn in all three engines, and what a tap opens as an iPhone, an Android phone, a Mac and other computers;
  pass a folder to get screenshots. (Firefox can't connect to another browser in the cloud container.)
- `scripts/e2e-map.mjs` (same dev server, real OpenFreeMap): nothing downloaded with the drawn map and its hint; then
  in Chromium a bubble's tap opening the real map, pieces saved under random names and never downloaded twice, the
  world's levels (about 30 MB), an old screen renewed, two live places moving, dark mode, choosing a place, offline with the saved
  map and before anything was saved, unused pieces removed, Delete saved map; then the map window in Firefox and
  WebKit (the drawn one, saying why, without WebGL); pass a folder to get screenshots.
- `scripts/e2e-offline.mjs` (builds two versions itself, serves them like GitHub Pages and logs every request):
  the worker's copy in Chromium, Firefox and WebKit: first visit, reload, a downloaded language kept, offline, a new
  version in one reload with only changed files downloaded (the language comes along), a language removed, the map
  engine's files kept only while the real map is on, and in Chromium a full reload and DevTools' "Disable cache".
- `scripts/e2e-delete.mjs` (same dev server): Delete (here only) / Don't send / Send again, the delivery marks, a text
  still waiting days later and going once connected, a late text joining the other side's chat where it comes, file
  retries (Don't send taking a file away on their side), markers (kept for days), the waiting list saved and read
  back after a reload (a text more than 50 messages back), in Chromium with Chromium and with WebKit.
- `scripts/e2e-reply.mjs` (same dev server): replies between Chromium and Chromium and WebKit (menu, button, links,
  deleting either end, odd ids, resending, reload, backups); replies to some words (selected in a text or a caption,
  Reply to selected words above the field, only those words in the bar and the quote on both sides, a tap lighting
  them up, all of it or two messages selected, a file taking the words, odd parts dropped, deleting the original),
  then the bubbles, the bar and choosing words (on the newest message's last line too, never hidden by the button) on
  an iPhone, an Android phone (a real finger swipe) and three computers; pass a folder to get screenshots.
- `scripts/e2e-read.mjs` (same dev server): read marks between Chromium and Chromium and WebKit: ✓✓ while their chat
  is closed or their tab hidden, green once they see it (opened, shown again), only what was on their screen read
  (the rest once scrolled to), one coming while they read older ones brought into view, Mark as read telling, one read
  while blocked told when the connection opens, telling turned off in Settings (read there, never told, also not once
  on again; theirs still shown), after a reload on both sides, a backup keeping the marks and the setting; then the
  marks on a computer, an iPhone, an Android phone and in Arabic; pass a folder to get screenshots.
- `scripts/e2e-unread.mjs` (same dev server): unread counts, the line, a hidden tab, a message that waited (at the
  end, the first unread), Mark as
  read / unread, a reload, Chromium with Chromium and with WebKit; then the day labels with a set clock and time zone,
  and midnight passing; pass a folder to get screenshots.
- `scripts/e2e-delete-everyone.mjs` (same dev server): Delete for everyone between Chromium and Chromium and WebKit
  (the box in Delete's question only on ours, both sides, replies, a copy kept out, their own messages out of reach, a
  file's content, one that waited a month, after a reload); Delete chat for everyone (the box in Delete chat's question, both chats
  closed and empty, a copy of the request, one that waited going first, a file coming stopped); Block with Delete chat
  and Delete for everyone ticked (the connection closes after, nothing of theirs heard while it waits); pass a folder to get
  screenshots (a phone too).
- `scripts/e2e-block.mjs` (same dev server): the backup check, a new invite keeping the block, then blocking from the
  menu (asked first; its boxes: Delete chat, Delete for everyone under it) ends a call and the connection, stops listening and connecting, the list's mark, the chat's bar,
  no Reply, their texts kept out, kept after a reload, unblocking, and what they sent meanwhile arriving once
  connected, Block with Delete chat ticked emptying our chat only; Chromium with Chromium and with WebKit; pass a folder to get screenshots.
- `scripts/e2e-archive.mjs` (same dev server): the backup check, a new invite keeping it, then archiving from the
  menu (the open chat stays), the Archived row's count and dot, the archived contacts' view, back by button, browser
  and on a phone (a chat's first), Mark all as read, a call still ringing, kept after a reload, a favourite kept,
  unarchiving the last one; Chromium with Chromium and with WebKit; pass a folder to get screenshots.
- `scripts/e2e-last-connected.mjs` (same dev server): the words for every distance (calendar months, a clock change),
  the backup check, then "online", the route icon, the time renewed, set on close and kept after a reload, Chromium
  with Chromium and with WebKit; pass a folder to get screenshots.
- `scripts/e2e-language.mjs` (same dev server): `t`, plural forms, the device's language picked, files loaded only
  when chosen, then the language window on the setup screen and in Settings (downloading, a failed download,
  offline, removing), kept after a reload, nothing on screen lost by a switch, every language in
  Settings on a phone-sized window (nothing wider than the screen), an Arabic device mirrored, in Chromium, Firefox
  and WebKit; pass a folder to get screenshots. `scripts/check-locales.mjs` (in `npm run build`): every language file
  against `en.json`. `scripts/make-intl-words.mjs`: finds, in Chromium, Firefox and WebKit, the languages whose Intl
  data a browser lacks, and writes CLDR's words (from Node's Intl) into their files.
- `scripts/e2e-theme.mjs` (same dev server): in Chromium, Firefox and WebKit, the device's theme, contrast and
  animations followed from the first paint and as they change, Settings → Appearance shown at once and kept after a
  reload (no other theme painted first), whatever the device; System again, Delete everything and a temporary identity
  leaving nothing saved; a call always dark; with animations off windows opening at once and a GIF standing still; pass
  a folder to get screenshots.
- `scripts/e2e-formats.mjs` (same dev server): in Chromium, Firefox and WebKit, patterns, a month next to a day, each
  choice, the device's region, digits, sizes, day labels, Azerbaijani's words where Chrome lacks them; then the
  Formats window, a custom pattern, a chat following a change at once, kept after a reload, countries named in the
  app's language, the device taken to another time zone; pass a folder to get screenshots.
- `scripts/e2e-contacts.mjs` (same dev server): the Contacts window in Chromium, Firefox and WebKit: everyone A to Z,
  archived and blocked marked, the search by names (no case or accents) and phone number, nothing found, a tap opening
  the chat, no contacts yet, a phone-sized window; pass a folder to get screenshots.
- `scripts/e2e-remove-chat.mjs` (same dev server): what counts as a chat with messages, then the chat list (contacts
  without messages left out, an empty chat shown while open) and Delete chat from the menu (asked first, Cancel keeps
  it, no Clear conversation): the open chat closes and empties, the contact stays in Contacts, their text or ours
  brings it back, opened from Contacts it shows while open, an archived one leaves the Archived row, after a reload,
  the list's words with no chats; Chromium with Chromium and with WebKit; pass a folder to get screenshots.
- `scripts/e2e-dialog.mjs` (same dev server): the windows in Chromium, Firefox and WebKit: on top, focus (the window,
  a field with autoFocus, Tab kept inside, back to what opened it; not to a text field on a phone), Escape, X, a tap
  beside, a window replacing another, a question over a window, a second Escape the browser forces, the backup's
  progress over a window, over full screen; pass a folder to get screenshots.
- `scripts/e2e-storage.mjs` (same dev server): both engines (SQLite; IndexedDB in Chromium without WebAssembly,
  with SQLite not downloaded, and WebKit's private window) in Chromium, Firefox and WebKit: messages, ids and a name
  shaped like SQL and HTML attacks saved, shown as text and kept after a reload, the places that keep the order,
  nothing readable on disk, a wrong key, SQLite not loading, a file saved by an older SQLite3 Multiple Ciphers;
  files kept once (one OPFS file per content, the last message deleting it, orphans removed), Delete everything
  leaving nothing; the move to SQLite with its progress, stopped and resumed, the files after it in the background (the bar, 16 MB
  batches deleted from IndexedDB once copied, files opening meanwhile, also half moved, a new file saved at once, a
  deleted one not copied, resumed), the old copy deleted; every page read (the last messages, before and after a
  place, by id, the first at or after a time, the count) against what was written, also with times out of order, and
  the places only growing (1500 messages joining at the end, each writing only itself). `ONLY=files`, `ONLY=moving`
  or `ONLY=pages` runs one part.
- `scripts/e2e-file-open.mjs` (same dev server): a file's bubble in Chromium, Firefox and WebKit and as an iPhone and
  an Android phone: a tap on the file opens a picture, video or PDF in a new tab and downloads anything else (HTML and
  SVG never run), a tap beside it, the right button or a long press opens the menu (Open, Download, Reply, Forward,
  Delete), playing a video doesn't; pass a folder to get screenshots.
- `scripts/e2e-known-files.mjs` (same dev server): a file we have sent again: by the same contact not sent (`have`),
  from another one checked and thrown away, or not sent with Skip files I already have ticked in Settings (kept after
  a reload), a sender whose bytes don't match their fingerprint (damaged); a big file
  saved while it comes, not kept in memory; senders that lie (more or fewer bytes, an endless size, a zip bomb)
  leaving nothing saved.
- `scripts/e2e-edit.mjs` (same dev server): editing between Chromium and Chromium and WebKit: Edit only on ours,
  the box with its words, the bar, ✓, Escape, X, the text from before given back, replying and editing ending each
  other, the new words and "edited" on both sides, a reply's part moved (lit up by a tap) or without a place once its
  words changed, "earlier version", edits lost on the way sent again and confirmed (one out of turn not made), one that never left, one whose message comes later, a caption, the message deleted while edited,
  after a reload; then the bar and bubbles on an iPhone, an Android phone and a computer; pass a folder to get
  screenshots.
- `scripts/e2e-drafts.mjs` (same dev server): the text being written in Chromium and WebKit, then as an iPhone: kept
  per chat while another one is open, through a reply started, switched and ended, gone once sent, the Send files
  window's caption, forgotten by Delete chat and Delete contact, never saved (a reload); pass a folder to get
  screenshots.
- `scripts/e2e-long-text.mjs` (same dev server): in Chromium, Firefox and WebKit, an iPhone and an Android phone, a
  long text (many lines or many words) showing 20 lines and Show more, which shows the rest without opening the menu,
  a short one without it, a file name over 100 characters cut in the middle (its end, extension and icon kept, the
  whole name in its title and shown by its Show more, which opens no menu and no file), a reply's quote of it, and the
  message box stopping at 16,384 characters (`MAX_TEXT_CHARS`), a text that long sent whole; pass a folder to get
  screenshots.
- `scripts/e2e-caption.mjs` (same dev server): captions between Chromium and Chromium and WebKit: the Send files
  window (chosen, pasted and dropped files, one left out, the typed text as the caption and given back on closing,
  Enter and Shift+Enter, only spaces), the caption on the first file only, under it, Copy text, a reply's quote, none
  on a voice message, the files in the chosen order on both sides, sent again from the saved message, after a
  reload, backups; then the window and bubbles on an
  iPhone, an Android phone and two computers (the time clear of the caption, nothing wider than the screen); pass a
  folder to get screenshots.
- `scripts/e2e-pick.mjs` (same dev server): selecting several messages between Chromium and Chromium and WebKit: the
  menu's Select, a click beside a bubble, ticking and unticking (a file not opening), X, Escape and back (the chat
  staying open), Copy's plain text in the chat's order, Delete (Delete for everyone only when all are ours, both
  sides), Forward in order with one note; then a long press beside a bubble (one on it still opening its menu) and
  the bar, ticks and question on an iPhone, an Android phone, a computer and in Arabic; pass a folder to get
  screenshots and the copied text.
- `scripts/e2e-pick-chats.mjs` (same dev server): selecting several chats, in Chromium, Firefox and WebKit: the list
  newest message first (favourites their own group, after a reload, no dragging), Ctrl- or Cmd-click and the menu's
  Select starting it, ticking and unticking, X, Escape and back; Rename only for one; favourites, read and unread,
  Archive and Unarchive (the archived view, its row and back button out of reach meanwhile), Block (only those not
  blocked yet) and Unblock, Delete chat (Delete for everyone saying which it can't reach) and Delete contact, each
  question singular for one and plural for several; then a long press, a tap and a scroll on an iPhone and an
  Android phone, and Arabic; last, Delete chat for everyone of a connected and a blocked contact together, Chromium
  with Chromium and with WebKit; pass a folder to get screenshots.
- `scripts/e2e-forward.mjs` (same dev server): forwarding between Chromium and Chromium and WebKit: the Forward
  window (contacts A to Z, the blocked one left out, the search, Show as forwarded only for theirs), a text to two
  contacts with a note after it, the mark on both sides and in the bubble, unticked, our own text never marked, a file
  forwarded back to its sender (one content on each device), voice and round video messages, a live location going as
  a one-time place, a message from another chat, kept after a reload; then the bubbles and the window on an iPhone, an
  Android phone and a computer; pass a folder to get screenshots.
- `scripts/e2e-pin.mjs` (same dev server): pinning between Chromium and Chromium and WebKit: Pin in the menu (not on
  ◷), the question with Also pin for everyone, ✓ pinned here without asking, the bar (our own and shared pins once
  each, newest first, "1 of 2", a tap going there and moving on, no Unpin on it, six pins: a line each in a window of four sliding with the one lit, lines cut at both edges in the middle, flush at the ends), Pin for everyone, their unpin leaving ours, Unpin
  asking only for a shared pin, a change lost on the way sent again and confirmed, Delete for everyone taking the pin,
  after a reload; a backup bringing both lists back without the change to send; then the bar, menu and question on an
  iPhone, an Android phone, a computer and in Arabic; `ONLY=pair`, `ONLY=backup` or `ONLY=drawn` runs one part; pass a
  folder to get screenshots.
- `scripts/e2e-reaction.mjs` (same dev server): reactions between Chromium and Chromium and WebKit: the quick ones and
  + in the menu (not on ◷), both sides and confirmed, theirs and ours on one message, the same one counted twice, a
  chip's tap taking ours away or reacting the same, the same one again taking it away, one replacing another, one lost
  on the way sent again and confirmed, a double-click (❤️, again taken away, no word selected), + opening the emoji
  grid (Unicode's nine groups in order, each emoji named once, a tab going to its group and lit, the lit one following
  the scroll, a search: "cat" finding the cats whole words first, every word in any case, nothing found, a tap
  choosing), after a reload, none in a blocked chat; then on an iPhone, an Android phone, a computer and in Arabic: a
  tap's menu waiting for a second tap, a double tap reacting without a menu, the wait learned from double taps and
  growing after a slower one, the chips on a text, a file and a location, the menu, the + window (the grid fitting,
  the search taking focus only with a keyboard, a tab, in Arabic a search in Arabic and in English, an emoji typed in
  the search picked); `ONLY=pair` or `ONLY=drawn` runs one part; pass a folder to get screenshots.
- `scripts/e2e-notes.mjs` (same dev server): Notes in Chromium, Firefox and WebKit: the first row, also empty; a text,
  a file with a caption, a voice message and a place (no live location) with no marks and nothing waiting, no calls, the
  menu, no double-click reaction, reply, edit without "edited", pin without a question, Select and Delete, forwarding to
  Notes and from them, after a reload, never a connection, Delete all notes; a temporary identity (memory only); a
  backup restored on a new device, into a temporary identity and over other notes (the window says so) with a file, or
  with Notes left out; then the list and the chat on an iPhone, an Android phone, a computer and in Arabic; `ONLY=chat`, `ONLY=backup` or
  `ONLY=drawn` runs one part, `ENGINE=chromium` (or firefox, webkit) one browser; pass a folder to get screenshots.
- `scripts/e2e-pages.mjs` (same dev server): a chat of 601 saved messages over four months, in SQLite in Chromium,
  Firefox and WebKit (as a phone) and IndexedDB in Chromium without WebAssembly: only the last page after a reload,
  scrolling up reading the pages before a screen early with what is on screen kept in place, up to the first message;
  a reply's quote of a message not loaded, a tap going there, the pages after read while scrolling down, the button
  back to the newest; a day label's calendar (only days with messages, the first and last months, a day chosen
  showing its first message; a year's months and the years, only those with messages, a message two years back gone
  to; one day label at the top; the week starting on Sunday when chosen in Formats' list of eight); pass a folder to
  get screenshots.
- `scripts/e2e-time.mjs` (same dev server): the world's time in Chromium, Firefox and WebKit, its services answered by
  the test (`scripts/worldTime.mjs`; the context blocks service workers, which in Firefox and WebKit would make the
  requests past the test) and the device clock moved through `Date.now`: all services 3 hours ahead (the bar, a
  message's time, the difference saved for a reload where none answers, an unsure time settled), one alone, a liar
  left out, none, too slow; a year ahead online, a year ahead and back offline (the wrong day shown, then settled
  between its neighbours, only Today), the same across a reload, and the other side's clock a year ahead (Chromium
  with Chromium and with WebKit); pass a folder to get screenshots. A test that sets the page's clock blocks the
  services (`blockWorldTime`) so the app goes by it.
- `scripts/e2e-place-search.mjs` (same dev server, real OpenFreeMap, Nominatim answered by the test): in Chromium what
  a search sends (the words, the language, the rough area, no cookies, only the site's address as referrer), nothing
  while typing, Enter and the button, the places nearest first with their distances, a pick flying the map there and the place
  arriving on the other side, the same search not asked again, two searches a second apart, nothing found, the service
  down, offline, no search in live mode or with the drawn map; Firefox and WebKit (the drawn map without WebGL: no
  search); the list's rows by screen height (2.5, 4.5 or 6.5: a half row at its end), all one height; pass a folder
  to get screenshots (a phone, an iPhone, an Android phone, a computer, a short screen, Arabic).
- `scripts/check-turn.mjs`, `scripts/check-relays.mjs`.
