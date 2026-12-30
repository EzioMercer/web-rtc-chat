# What each browser test checks

They all run through `npm run e2e` (see SKILL.md). "Screenshots": `--shots=folder`. "Parts": what `ONLY` picks.

- `scripts/e2e-media.mjs`: two browsers connect by hand-copied codes and test voice/video messages (held, by a click, by
  keyboard, from the paper clip), the TURN
  limit, zipped files and echo detection with the guard.
- `scripts/e2e-backup.mjs`: saved chats, backups and restores in Chromium, Firefox and WebKit
  (also across them), errors, a backup damaged or cut off in its files (the messages here, the bubbles and Settings
  saying what isn't, only that brought by the same backup), name clashes, protection changes, one tab, a 1 GB backup
  made and restored while the app is used (memory, cancelling, a tab closed while the files come), and each file once in
  a backup with the saved map ticked or not, restored with file storage and without (part `once`).
- `scripts/e2e-batches.mjs`: batches between Chromium and Chromium and WebKit: a text in one of its
  own, confirmed once and only when saved (not while the save goes on, nor when it fails: then sent again, there
  once), five different changes lost on the way going again in one batch with one answer, two messages deleted
  together in one, our own text saved at once.
- `scripts/e2e-a11y.mjs`: in Chromium, Firefox and WebKit: by keyboard the messages, menus, emoji grid
  and calendar, and where the focus is after each; what is said by itself (messages, notes, calls), the chat list's and
  messages' names, a field's error; every screen checked by axe-core (WCAG 2.2 A and AA, best practices), its colours in
  all four themes (AAA with higher contrast); a phone's messages taking no focus; parts `keyboard`,
  `spoken`, `setup`, `windows`, `player`, `speech`, `chats` and `calls`; screenshots.
- `scripts/e2e-camera.mjs`: an audio call with each camera turned on and off; a video call
  answered with audio only, then the camera turned on;
  switching between two (fake) cameras; the small picture moved and swapped, and full screen, by keyboard; the route shown from the other side's word about its end of the path.
- `scripts/e2e-connect.mjs` (relays made up by the test: `scripts/lib/fakeRelays.mjs`): coming back to the app (`back`:
  working relay connections kept, only dead ones opened again, one relay down leaving the others alone, the time asked
  only after a clock jump); trying someone who isn't there (`waiting`: how often, whichever chat is open, either side
  opening the app, a note a relay kept); an open connection whose path breaks (`rescue`,
  `scripts/lib/breakablePath.mjs`), with live and with dead relays: the time it takes, and that it stays the same one.
- `scripts/e2e-move.mjs`: a call moves to a new connection, goes back when it breaks, and stays when
  the test fails.
- `scripts/e2e-elsewhere.mjs`: a call while another chat or the list is open: their voice without a gap, the bar (what
  it says, mute, hang up), the small video (dragged by mouse and keyboard, never over the bars, a tap back to the call,
  closed: their video isn't sent after 10 seconds), a call coming in. `wide` and `phone`, Chromium and WebKit;
  screenshots.
- `scripts/e2e-floating.mjs`: the call in a floating window. `window`: ours (its video, buttons and looks, the app's colour followed, kept from
  chat to chat, their video coming while the app is out of sight, closed by the button, by the browser and with the
  call, offered to the browser only while there is video); `video`: where only a `<video>` floats; `none`: no button;
  `refused`: said in the chat. Chromium with things taken away. That Chrome opens it by itself can't be seen here: its
  test build never does. Screenshots.
- `scripts/e2e-watching.mjs`: video nobody looks at. `basics`: out of sight for 10 seconds, their video stops and the
  sound goes on, nothing to see on the other side, no new offer, back within a second of looking again (measured);
  `meanwhile`: another camera, the camera off and on, both away, a screen; `limit`: the relay's lower quality;
  `floating`: a floating window; `moved`: a move to another connection; `calls`: the next call, one answered while the
  caller is away, an audio call; `setting`: turned off. In parts named `webkit`, WebKit watches, then sends.
- `scripts/e2e-profile.mjs`: in Chromium, Firefox and WebKit pictures made, moods checked (one
  emoji, the emoji form added) and chosen (the square opening the emoji grid, a tap choosing and closing it, Escape
  closing only it, the search, Remove mood, text or two emojis not chosen, one typed with a skin tone chosen), names,
  phone numbers checked (mobile only, cut at their country's length), saved and spaced, birthdays checked (with or
  without the year), the country guessed and searched, backups; two browsers swap, change and remove profiles, and
  keep them after a reload; a contact added without a name shows theirs, ours for them wins, and clearing it brings
  theirs back; parts set to Nobody in Privacy removed on the other side (also when hidden while it was away), Escape
  closing only the choice, back when set to My contacts, kept after a reload and in backups; Except: the search, taken
  only with Save, the only one who doesn't see a part or the only one who does, each choice with its own.
- `scripts/e2e-real-relays.mjs` (the build that ships, real relays): Chromium adds Firefox and
  WebKit with invites, checks safety codes, one saved key per contact and a reconnect after reload.
- `scripts/e2e-location.mjs`: a one-time and a live location between Chromium and Chromium and
  WebKit (start confirmed, moves without confirmation, stop confirmed; a late move, a move with a text's id and a start
  that already ended), one until stopped (runs on with each move, no time left), nothing left waiting after, theirs
  deleted never coming back once the marker is gone, an old live one more than 50 messages back still getting its stop
  from the waiting list, then every bubble and both share
  windows drawn in all three engines, and what a tap opens as an iPhone, an Android phone, a Mac and other computers;
  screenshots. (Firefox can't connect to another browser in the cloud container.)
- `scripts/e2e-map.mjs` (real OpenFreeMap): nothing downloaded with the drawn map and its hint; then
  in Chromium a bubble's tap opening the real map, pieces saved under random names and never downloaded twice, the
  world's levels (about 30 MB), an old screen renewed, two live places moving, dark mode, choosing a place, offline with the saved
  map and before anything was saved, unused pieces removed, Delete saved map; then the map window in Firefox and
  WebKit (the drawn one, saying why, without WebGL); screenshots.
- `scripts/e2e-offline.mjs` (builds two versions itself, makes more of them, serves them like GitHub Pages and logs
  every request): the worker's copy in Chromium, Firefox and WebKit: first visit, a reload asking the site for no page
  and no file, a downloaded language kept, offline, a new version downloaded in the background (only changed files, the
  language comes along), said, opened by its Reload and not said again, several versions in a row, another tab still on
  the old one, a version whose files aren't all there, a kept page that can't start (its Reload opens the site's), a
  language removed, the map engine's files kept only while the real map is on (and the speech engine's only once it is used), and in Chromium a full reload and
  DevTools' "Disable cache"; `ENGINE=chromium` (or firefox, webkit) runs one browser.
- `scripts/e2e-delete.mjs`: Delete (here only) / Don't send / Send again, the delivery marks, a text
  still waiting days later and going once connected, a late text joining the other side's chat where it comes, file
  retries (Don't send taking a file away on their side), markers (kept for days), the waiting list saved and read
  back after a reload (a text more than 50 messages back), in Chromium with Chromium and with WebKit.
- `scripts/e2e-reply.mjs`: replies between Chromium and Chromium and WebKit (menu, button, links,
  deleting either end, odd ids, resending, reload, backups); replies to some words (selected in a text or a caption,
  Reply to selected words above the field, only those words in the bar and the quote on both sides, a tap lighting
  them up, all of it or two messages selected, a file taking the words, odd parts dropped, deleting the original),
  then the bubbles, the bar and choosing words (on the newest message's last line too, never hidden by the button) on
  an iPhone, an Android phone (a real finger swipe) and three computers; screenshots.
- `scripts/e2e-read.mjs`: read marks between Chromium and Chromium and WebKit: ✓✓ while their chat
  is closed or their tab hidden, green once they see it (opened, shown again), only what was on their screen read
  (the rest once scrolled to), one coming while they read older ones brought into view, Mark as read telling, one read
  while blocked told when the connection opens, Read marks set to Nobody in Privacy (read there, never told, also not
  once set back; theirs still shown), all but them, nobody but them, after a reload on both sides, a backup
  keeping the marks and the setting; then the
  marks on a computer, an iPhone, an Android phone and in Arabic; screenshots.
- `scripts/e2e-unread.mjs`: unread counts, the line, a hidden tab, a message that waited (at the
  end, the first unread), Mark as
  read / unread, a reload, Chromium with Chromium and with WebKit; then the day labels with a set clock and time zone,
  and midnight passing; screenshots.
- `scripts/e2e-delete-everyone.mjs`: Delete for everyone between Chromium and Chromium and WebKit
  (the box in Delete's question only on ours, both sides, replies, a copy kept out, their own messages out of reach until
  they let us in Privacy, everyone or only us, then one and several of theirs, off again under the open question, a
  file's content, one that waited a month, after a reload); Delete chat for everyone (the box in Delete chat's question, both chats
  closed and empty, a copy of the request, one that waited going first, a file coming stopped); Block with Delete chat
  and Delete for everyone ticked (the connection closes after, nothing of theirs heard while it waits); screenshots (a phone too).
- `scripts/e2e-block.mjs`: the backup check, a new invite keeping the block, then blocking from the
  menu (asked first; its boxes: Delete chat, Delete for everyone under it) ends a call and the connection, stops listening and connecting, the list's mark, the chat's bar,
  no Reply, their texts kept out, kept after a reload, unblocking, and what they sent meanwhile arriving once
  connected, Block with Delete chat ticked emptying our chat only; Chromium with Chromium and with WebKit; screenshots.
- `scripts/e2e-archive.mjs`: the backup check, a new invite keeping it, then archiving from the
  menu (the open chat stays), the Archived row's count and dot, the archived contacts' view, back by button, browser
  and on a phone (a chat's first), Mark all as read, a call still ringing, kept after a reload, a favourite kept,
  unarchiving the last one; Chromium with Chromium and with WebKit; screenshots.
- `scripts/e2e-snooze.mjs`: snoozing one chat (how long, until when in its row, the bell and the grey count, End snooze)
  and several (only those not snoozed yet), one ending by itself, the Archived row's count, by keyboard, kept after a
  reload and by a new invite, in Chromium, Firefox and WebKit; its window on an iPhone and an Android phone, also in
  Arabic; screenshots.
- `scripts/e2e-notifications.mjs`: what is new told while the app is open. The sound (its notes counted) and the count
  in the tab's title in Chromium, Firefox and WebKit (not from a snoozed chat, no sound in a call); the banner on an
  iPhone and an Android phone, also in Arabic (its words by the settings, more in the same one, a tap, X, Escape, swipes,
  over a window, read or deleted, how long it stays); the system's notifications in full Chromium (`system`: messages
  and calls, a tap, sent through the real service worker, none left after a reload); the settings window and the
  browser's answer (`settings`); screenshots.
- `scripts/e2e-last-connected.mjs`: the words for every distance (calendar months, a clock change),
  the backup check, then "online", the route icon, the time renewed, set on close and kept after a reload, Chromium
  with Chromium and with WebKit; screenshots.
- `scripts/e2e-language.mjs`: `t`, plural forms, the device's language picked, files loaded only
  when chosen, then the language window on the setup screen and in Settings (downloading, a failed download,
  offline, removing), kept after a reload, nothing on screen lost by a switch, every language in
  Settings on a phone-sized window (nothing wider than the screen), an Arabic device mirrored, in Chromium, Firefox
  and WebKit; screenshots. `scripts/check-locales.mjs` (in `npm run build`): every language file
  against `en.json`. `scripts/make-intl-words.mjs`: finds, in Chromium, Firefox and WebKit, the languages whose Intl
  data a browser lacks, and writes CLDR's words (from Node's Intl) into their files.
- `scripts/e2e-theme.mjs`: in Chromium, Firefox and WebKit, the device's theme, contrast and
  animations followed from the first paint and as they change, Settings → Appearance shown at once and kept after a
  reload (no other theme painted first), whatever the device; System again, Delete everything and a temporary identity
  leaving nothing saved; the app's colour, a ready one and any: exactly it on a button, a shade of it with higher
  contrast, there from the first paint, blue again as it was; a call always dark; with animations off windows opening at
  once and a GIF standing still; screenshots.
- `scripts/e2e-color-file.mjs`: in Chromium, Firefox and WebKit, Save these colours and Open a colour file: opened
  unchanged, with a few colours changed (kept after a reload, there from the first paint), a hostile one (nothing asked
  of its server, no styles but colours, what wasn't used said), one nobody can read (warned about, Settings in the app's
  own colours), one without colours; a chosen colour saved and opened; what passes for a colour; screenshots.
- `scripts/e2e-formats.mjs`: in Chromium, Firefox and WebKit, patterns, a month next to a day,
  each choice, the device's region, digits, sizes, day labels, Azerbaijani's words where Chrome lacks them; then the
  Formats window, a custom pattern, a chat following a change at once, kept after a reload, countries named in the
  app's language, the device taken to another time zone; screenshots.
- `scripts/e2e-contacts.mjs`: the Contacts window in Chromium, Firefox and WebKit: everyone A to Z,
  archived and blocked marked, the search by names (no case or accents) and phone number, nothing found, a tap opening
  the chat, no contacts yet, a phone-sized window; screenshots.
- `scripts/e2e-contact-page.mjs`: a contact's own page in Chromium, Firefox and WebKit: opened from the chat's header (by
  keyboard, the focus back after) and from the menu of a chat that isn't open, what they told us and nothing they
  didn't, the phone number spaced and to call, each action with the page staying open, deleting the contact closing it;
  its lists (Media, Files, Voice, Links) in tabs: by keyboard, empty, filling while open, whose and when, a file
  opened, where a link really goes, Show in chat with the focus on the message; `media`: small pictures of photos
  (turned, wide, a drawing, a broken one) and a video, saved and gone with the photo, the grid by keyboard, a tile's
  menu; `long`: links over almost four years, all of them coming once each way, never more than 170 drawn, nothing
  moving by itself, the months' names at the top, a list that couldn't be read tried again, a month gone to by keyboard,
  one that comes meanwhile, an old message gone to; `years`: the same for a grid of 600 photos (none changes its
  column), text twice as big and back, its two Tab stops; on a phone with a long name, text twice as big and Arabic; screenshots.
- `scripts/e2e-remove-chat.mjs`: what counts as a chat with messages, then the chat list (contacts
  without messages left out, an empty chat shown while open) and Delete chat from the menu (asked first, Cancel keeps
  it, no Clear conversation): the open chat closes and empties, the contact stays in Contacts, their text or ours
  brings it back, opened from Contacts it shows while open, an archived one leaves the Archived row, after a reload,
  the list's words with no chats; Chromium with Chromium and with WebKit; screenshots.
- `scripts/e2e-dialog.mjs`: the windows in Chromium, Firefox and WebKit: on top, focus (the window,
  a field with autoFocus, Tab kept inside, back to what opened it; not to a text field on a phone), Escape, X, a tap
  beside, a window replacing another, a question over a window, a second Escape the browser forces, a restore's
  progress over a window, over full screen; screenshots.
- `scripts/e2e-storage.mjs`: the saved data (SQLite) in Chromium, Firefox and WebKit, with file storage and without
  (`indexeddb`: as in private windows): messages, ids and a name shaped like SQL and HTML attacks saved, shown as text
  and kept after a reload, the places that keep the order, nothing readable on the device, bad requests and keys
  refused, a wrong key, SQLite not downloaded, a file saved by an older SQLite3 Multiple Ciphers; files kept once (one
  OPFS file per content, the last message deleting it, orphans removed), Delete everything leaving nothing; every page
  read (the last messages, before and after a place, by id, the first at or after a time, the count, each list page by
  page both ways and counted) against what was written, also with times out of order, small pictures, and the places
  only growing (1500 messages joining at the end, each writing only itself); without WebAssembly the setup saying so and Temporary working. Parts `old`, `data` (with the pages),
  `files`, `not downloaded`, `no webassembly`.
- `scripts/e2e-file-open.mjs`: a file's bubble in Chromium, Firefox and WebKit and as an iPhone and
  an Android phone: a tap on the file opens a picture, video (an iPhone's .mov too), sound or PDF in a new tab and
  downloads anything else (HTML and SVG never run) and a video that can't be played, a tap beside it, the right button or a long press opens the menu (Open, Download, Reply, Forward,
  Delete), playing a video doesn't; screenshots.
- `scripts/e2e-player.mjs`: the player for video and sound files. `works` (Chromium, Firefox, WebKit): by click, button
  and keys, the timeline pressed, dragged and by arrows, the frame pointed at (over the dot, or the mouse's mark),
  volume, speed, one heard at a time, full screen (WebKit: our own over the window), no menu or reaction of the
  message's from it, one that can't be played;
  `tab`: in its tab, also after a reload; `phone`: by finger; `drawn`: every state and look as screenshots, and whether
  its buttons are big enough and clear of each other. Its files: `lib/makeFilm.mjs`, `lib/makeWav.mjs`,
  `lib/putFiles.mjs` (into a chat without a sender).
- `scripts/e2e-speech.mjs`: voice messages as text, with a made-up engine and Hugging Face (`lib/fakeSpeech.mjs`: it
  knows each sound by its length; `lib/sendNotes.mjs` records nothing, it sends files). `works` (Chromium, Firefox,
  WebKit): nothing asked before the user agrees, the others by themselves, a missing language, the language changed,
  removed, after a reload, all deleted; `words`: the word being said, a click, selecting; `keyboard`; `pair`: a reply to
  a part of one, for who has a text and who hasn't; `search`; `settings`; `trouble`; `drawn`: screenshots.
- `scripts/e2e-captions.mjs`: captions of videos and sound, with the same made-up engine (it knows a film's minutes by
  their tone, see `lib/makeFilm.mjs`). `works` (Chromium, Firefox, WebKit): asked first, the words of the moment, off and
  on, key C, the language, after a reload, removed; `long`: a film of some minutes from where it is played, stopped and
  gone on with, nothing lost; `tab`: in its tab, with its windows there; `search`; `trouble` (also a call meanwhile);
  `drawn`: every state as screenshots.
- `scripts/e2e-speech-model.mjs` (real Hugging Face, 40 MB): the real engine writes out a real sentence, and the captions
  of a file of more than a minute.
- `scripts/e2e-previews.mjs`: what files show in a chat. `read` (Chromium, Firefox, WebKit; saved, after a reload): a
  picture and a sound read only near the screen, let go of far from it with their place kept, read again on the way
  back, one being played or stopped halfway kept; a zip and a PDF never read for being on screen, one whose content is
  missing saying so. `pair` (Chromium with Chromium and with WebKit): a picture's and a video's size sent with it, its
  place as big before it comes and both lists at their end the whole time (many shapes, a caption, one without a size
  or with a wrong one, the message field growing). `drawn`: a chat with pictures opened at its end on a phone and a
  computer in each browser, and what is on screen staying while scrolling up past them; screenshots.
- `scripts/e2e-big-files.mjs`: big saved files are never whole in memory. `played`: in Chromium a video and a long sound
  read as they are played (few pieces before Play and after a jump, nothing of them in the profile's folder
  unencrypted, a tab of their own, let go of far from the screen; one that can't be played is downloaded); in Firefox and WebKit whole, as Firefox would keep
  them on the disk and Safari may. `downloaded`: in all three piece by piece, its name in another alphabet and every byte kept.
- `scripts/e2e-known-files.mjs`: a file we have sent again: by the same contact not sent (`have`),
  from another one checked and thrown away, or not sent with Skip files I already have ticked in Settings (kept after
  a reload), a sender whose bytes don't match their fingerprint (damaged); a big file
  saved while it comes, not kept in memory; senders that lie (more or fewer bytes, an endless size, a zip bomb)
  leaving nothing saved.
- `scripts/e2e-edit.mjs`: editing between Chromium and Chromium and WebKit: Edit only on ours,
  the box with its words, the bar, ✓, Escape, X, the text from before given back, replying and editing ending each
  other, the new words and "edited" on both sides, a reply's part moved (lit up by a tap) or without a place once its
  words changed, "earlier version", edits lost on the way sent again and confirmed (one out of turn not made), one that never left, one whose message comes later, a caption, the message deleted while edited,
  after a reload; then the bar and bubbles on an iPhone, an Android phone and a computer; screenshots.
- `scripts/e2e-failed.mjs`: what the app says instead of a blank page, in Chromium, Firefox and WebKit: the storage
  blocked (refused, missing, broken), in the device's language too, a storage that never answers, the app's code not
  downloaded, one the browser can't run, no JavaScript; then messages, one message, the composer, the call's panel, a
  chat, the list, a window and the whole screen that can't be drawn (components of the tests' build break when told
  to): only that part goes, the call and the words being written stay, Try again brings it back, the report has
  nothing anyone wrote; the windows that come after the start (features/later) opened before their file is here, when
  it can't be had and once it can, a call ringing without it; axe on each of these screens; screenshots.
- `scripts/e2e-drafts.mjs`: the text being written in Chromium and WebKit, then as an iPhone: kept
  per chat while another one is open, through a reply started, switched and ended, gone once sent, the Send files
  window's caption, forgotten by Delete chat and Delete contact, never saved (a reload); screenshots.
- `scripts/e2e-qr.mjs`: an invite's QR code scanned in Chromium, Firefox and WebKit, held in front of a wide, an
  upright and a small camera (a canvas's stream): opened, only the square shown looked through (at most 640 px), the
  browser's own reader used, ours once it fails, a code that is no invite, the camera off after; screenshots.
- `scripts/e2e-long-text.mjs`: in Chromium, Firefox and WebKit, an iPhone and an Android phone, a
  long text (many lines or many words) showing 20 lines and Show more, which shows the rest without opening the menu,
  a short one without it, a file name over 100 characters cut in the middle (its end, extension and icon kept, the
  whole name in its title and shown by its Show more, which opens no menu and no file), a reply's quote of it, and the
  message box stopping at 16,384 characters (`MAX_TEXT_CHARS`), a text that long sent whole; the box growing with its
  text and scrolling only past six lines, on dense screens in many text sizes, sized by the browser and by the app;
  empty, as high as its placeholder; screenshots.
- `scripts/e2e-caption.mjs`: captions between Chromium and Chromium and WebKit: the Send files
  window (chosen, pasted and dropped files, one left out, the typed text as the caption and given back on closing,
  Enter and Shift+Enter, only spaces), the caption on the first file only, under it, Copy text, a reply's quote, none
  on a voice message, the files in the chosen order on both sides, sent again from the saved message, after a
  reload, backups; then the window and bubbles on an
  iPhone, an Android phone and two computers (the time clear of the caption, nothing wider than the screen); screenshots.
- `scripts/e2e-smaller.mjs`: photos and videos sent smaller. `own` (Chromium, Firefox, WebKit, in Notes): Smaller and
  Original in the Send files window, only with a photo that isn't small, the choice kept, by keyboard; the copy turned
  upright and without the camera's words, made in a worker; moving, see-through and small ones as they are. `pair`
  (Chromium with Chromium and WebKit): one sent before its copy is made keeps its place on both sides, and is taken back.
  `video` (all three, in Notes): one as a phone films it (`scripts/lib/makeVideo.mjs`): how big it will be, then upright,
  small, playing (its bubble too), without the place, after a reload; without an encoder, unreadable, Original. `film`
  (Chromium with Chromium and WebKit): how far it is, played on the other side, taken back halfway, tried again when it
  breaks, failing when it breaks twice. `drawn`: the window and such a bubble on phones, a computer, in Arabic and with
  text twice as big; screenshots.
- `scripts/e2e-performance.mjs`: how many components run (counted by `scripts/lib/countDraws.mjs`, as React's DevTools
  do) when a chat with 300 messages opens, a text or a reaction comes, another chat gets a text and one is written, each
  with its limit. In Chromium only: the counts are the app's, not the browser's.
- `scripts/e2e-pick.mjs`: selecting several messages between Chromium and Chromium and WebKit: the
  menu's Select, a click beside a bubble, ticking and unticking (a file not opening), X, Escape and back (the chat
  staying open), Copy's plain text in the chat's order, Delete (Delete for everyone only when all are ours, both
  sides), Forward in order with one note; then a long press beside a bubble (one on it still opening its menu) and
  the bar, ticks and question on an iPhone, an Android phone, a computer and in Arabic; screenshots and the copied text.
- `scripts/e2e-pick-chats.mjs`: selecting several chats, in Chromium, Firefox and WebKit: the list
  newest message first (favourites their own group, after a reload, no dragging), Ctrl- or Cmd-click and the menu's
  Select starting it, ticking and unticking, X, Escape and back; Rename only for one; favourites, read and unread,
  Archive and Unarchive (the archived view, its row and back button out of reach meanwhile), Block (only those not
  blocked yet) and Unblock, Delete chat (Delete for everyone saying which it can't reach) and Delete contact, each
  question singular for one and plural for several; then a long press, a tap and a scroll on an iPhone and an
  Android phone, and Arabic; last, Delete chat for everyone of a connected and a blocked contact together, Chromium
  with Chromium and with WebKit; screenshots.
- `scripts/e2e-forward.mjs`: forwarding between Chromium and Chromium and WebKit: the Forward
  window (contacts A to Z, the blocked one left out, the search, Show as forwarded only for theirs), a text to two
  contacts with a note after it, the mark on both sides and in the bubble, unticked, our own text never marked, a file
  forwarded back to its sender (one content on each device), voice and round video messages, a live location going as
  a one-time place, a message from another chat, kept after a reload; then the bubbles and the window on an iPhone, an
  Android phone and a computer; screenshots.
- `scripts/e2e-pin.mjs`: pinning between Chromium and Chromium and WebKit: Pin in the menu (not on
  ◷), the question with Also pin for everyone, ✓ pinned here without asking, the bar (our own and shared pins once
  each, newest first, "1 of 2", a tap going there and moving on, no Unpin on it, six pins: a line each in a window of four sliding with the one lit, lines cut at both edges in the middle, flush at the ends), Pin for everyone, their unpin leaving ours, Unpin
  asking only for a shared pin, a change lost on the way sent again and confirmed, Delete for everyone taking the pin,
  after a reload; a backup bringing both lists back without the change to send; then the bar, menu and question on an
  iPhone, an Android phone, a computer and in Arabic; parts `pair`, `backup`, `drawn`; screenshots.
- `scripts/e2e-reaction.mjs`: reactions between Chromium and Chromium and WebKit: the quick ones and
  + in the menu (not on ◷), both sides and confirmed, theirs and ours on one message, the same one counted twice, a
  chip's tap taking ours away or reacting the same, the same one again taking it away, one replacing another, one lost
  on the way sent again and confirmed, a double-click (❤️, again taken away, no word selected), + opening the emoji
  grid (Unicode's nine groups in order, each emoji named once, a tab going to its group and lit, the lit one following
  the scroll, a search: "cat" finding the cats whole words first, every word in any case, nothing found, a tap
  choosing), after a reload, none in a blocked chat; then on an iPhone, an Android phone, a computer and in Arabic: a
  tap's menu waiting for a second tap, a double tap reacting without a menu, the wait learned from double taps and
  growing after a slower one, the chips on a text, a file and a location, the menu, the + window (the grid fitting,
  the search taking focus only with a keyboard, a tab, in Arabic a search in Arabic and in English, an emoji typed in
  the search picked); parts `pair`, `drawn`; screenshots.
- `scripts/e2e-notes.mjs`: Notes in Chromium, Firefox and WebKit: the first row, also empty; a text,
  a file with a caption, a voice message and a place (no live location) with no marks and nothing waiting, no calls, the
  menu, no double-click reaction, reply, edit without "edited", pin without a question, Select and Delete, forwarding to
  Notes and from them, after a reload, never a connection, Delete all notes; a temporary identity (memory only); a
  backup restored on a new device, into a temporary identity and over other notes (the window says so) with a file, or
  with Notes left out; then the list and the chat on an iPhone, an Android phone, a computer and in Arabic; parts `chat`,
  `backup`, `drawn`; screenshots.
- `scripts/e2e-search.mjs`: searching in Chromium, Firefox and WebKit, and with IndexedDB in place of file storage: all
  chats (contacts, then messages, the nearest to what was typed first, words' beginnings in any order, only what was typed lit up, case and accents, nothing found, a
  message deleted, edited or come meanwhile), one opening at its place with nothing after it seen, many results read
  page by page and how long one letter takes in 20,000 messages, a long search letting others go first, stopping when
  another begins, the waiting sign while one takes long; one chat (the newest at once, the arrows, in
  the lower right corner and over no message found, and Enter, its place, selecting meanwhile); going back closing each in turn, a Chinese character put together, a temporary
  identity; then on an iPhone, an Android phone, a computer and in Arabic; parts `all`, `many`, `one`, `back`, `typing`,
  `temporary`, `drawn`; screenshots.
- `scripts/e2e-pages.mjs`: a chat of 601 saved messages over four months, in Chromium, Firefox and
  WebKit (as a phone): only the last page after a reload,
  scrolling up reading the pages before a screen early with what is on screen kept in place, up to the first message;
  a reply's quote of a message not loaded, a tap going there, the pages after read while scrolling down, the button
  back to the newest; a day label's calendar (only days with messages, the first and last months, a day chosen
  showing its first message; a year's months and the years, only those with messages, a message two years back gone
  to; one day label at the top; the week starting on Sunday when chosen in Formats' list of eight); screenshots.
- `scripts/e2e-time.mjs`: the world's time in Chromium, Firefox and WebKit, its services answered by
  the test (`scripts/worldTime.mjs`; the context blocks service workers, which in Firefox and WebKit would make the
  requests past the test) and the device clock moved through `Date.now`: all services 3 hours ahead (the bar, a
  message's time, the difference saved for a reload where none answers, an unsure time settled), one alone, a liar
  left out, none, too slow; a year ahead online, a year ahead and back offline (the wrong day shown, then settled
  between its neighbours, only Today), the same across a reload, and the other side's clock a year ahead (Chromium
  with Chromium and with WebKit); screenshots. A test that sets the page's clock blocks the
  services (`blockWorldTime`) so the app goes by it.
- `scripts/e2e-place-search.mjs` (real OpenFreeMap, Nominatim answered by the test): in Chromium what
  a search sends (the words, the language, the rough area, no cookies, only the site's address as referrer), nothing
  while typing, Enter and the button, the places nearest first with their distances, a pick flying the map there and the place
  arriving on the other side, the same search not asked again, two searches a second apart, nothing found, the service
  down, offline, no search in live mode or with the drawn map; Firefox and WebKit (the drawn map without WebGL: no
  search); the list's rows by screen height (2.5, 4.5 or 6.5: a half row at its end), all one height; screenshots (a phone, an iPhone, an Android phone, a computer, a short screen, Arabic).
- `scripts/check-turn.mjs`, `scripts/check-relays.mjs`.
