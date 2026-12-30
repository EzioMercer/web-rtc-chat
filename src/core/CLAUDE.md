# core

Engine code with no React and no Redux in it: it never imports store/, features/, ui/ or hooks/ (lint enforces it;
store/ never imports features/, ui/ or hooks/ either). Types shared by the store and the engine live here.

Folders without a CLAUDE.md of their own:

- `contacts/` Contact's type, shownName, isSnoozed
- `settings/` the settings' types and DEFAULT_SETTINGS
- `privacy/` Permission (what contacts may see of us or do here), isAllowed (a choice for everyone and a contact's
  exceptions to it, isExcepted)
- `signaling/` what goes through relays (types.ts), sealing and invite links
- `nostr/` relay pool, mailboxes (mailboxDays: today's, both days' around midnight), listen/publish: one subscription on
  each relay (subscribeTo), a relay that dropped or closed it subscribed to again alone (checkRelays); renewRelays (each
  connection tested by a small question, relayAnswers, only the dead ones opened again: after a while in the background,
  or when no relay took what we sent)
- `identity/` keys, the encrypted vault (a data key under the protection's key), contacts, settings; passphrase/ (the
  key made from a passphrase: Argon2id in a worker, on the page where it can't run)
- `backup/` the .p2pchat file. Making: collectBackup (the chats as they are now), writeBackup (writeText,
  writeContents, writeMap) through createBackupWriter, ahead (a few pieces prepared at once), scanChats and
  measureBackup (each chat's count, files and a sample of text, read from the saved data, for the plan and the
  estimate); what is said in a content goes with it (Speech records). Restoring: createRecordReader and
  openRecords, readBackupPreview, then restoreText (readText, chooseChats, mergeContacts, saveText or keepText), then
  restoreFiles (readParts, restoreContent, restoreMap); skipText for only the missing files
- `download/` what goes to the disk piece by piece (a backup, a big file): openDownload (openStreamDownload, through
  public/sw.js; openMemoryDownload where there is no worker)
- `failure/` what went wrong, for the screens that say so: failureOf (FailureKind, by the errors thrown for it:
  StorageClosed, MissingFile), failureReport (for a bug report: nothing anyone wrote, no name, key or invite in it)
- `loading/` files of the app that aren't in its first download: onDemand (an import() outside components, loaded once,
  tried again, MissingFile when it can't be had; loadMissingStyles), whenIdle
- `tab/` claimTab: one tab at a time (Web Locks)
- `worker/` registerWorker: public/sw.js keeps each version of the app as one whole set in a cache of its own (the page
  put there last, so page and files are always of one version; vite.config.ts writes the file list, the version and
  when it was built into it), with the downloaded languages' files (their texts and emoji words; keepLanguages tells it
  which, at start and on a change), MapLibre's while the real map is on (keepMapFiles) and TinyASR's once speech is
  written out (keepSpeechFiles), and streams backups. The
  page opens from the newest whole set, asking nothing. A new version's worker downloads its set and waits; once its
  page runs, appStarted has it take over and drop the older sets (not while another tab is open). `?fresh` in the
  address (reloadApp, index.html's Reload) opens the app from the site instead: the way out of a kept one that can't
  start. giveAddress: a big saved video or sound at an address of its own (saved-file/<random id>), whose parts the
  worker gets from the page as the player asks for them (Range), nothing about it kept in the worker, which may be
  stopped at any time; only in Chromium, as Firefox keeps what it plays from an address on the disk, unencrypted,
  and Safari may. askWorker and answerPage: one heavy question answered in a worker of its own, so the page never freezes (it can
  tell things on the way, and waits until each is dealt with);
  whoever asks does it on the page when the worker can't run
- `update/` a new version (findUpdate: fetchVersion, then its files kept, then said by UpdateNotice), reloadApp
- `crypto/` small WebCrypto helpers
- `theme/` what is chosen (ThemeChoice, ContrastChoice, AnimationsChoice) and what is shown (Look: the names in
  styles/themes; Motion): lookFor, motionFor, watchDevice (the device's own settings), showLook (puts them on the page),
  darkLook, readTheme / saveTheme, showColors (a chosen colour's or file's styles). colors/: ColorParts are what differs
  from our colours: chosenColors makes them from one colour (followingColors: our core colours in its hue, as bright as
  ours; exactColors: what stands on the colour itself), readColors from a colour file (writeColors writes one); partsCss
  makes the styles, partsOf reads them back; weakPairs finds what is hard to see
- `turn/, update/, map/fetchMapFile.ts, time/askSource.ts, places/searchPlaces.ts, speech/fetchSpeechFile.ts` (and the
  speech worker, its engine from our site) the only modules allowed to fetch (lint enforces it)
- `places/` finding a place by its address: searchPlaces (Nominatim, one search at a time at least SEARCH_GAP_MS apart,
  answers kept in memory by search, the site's address as referrer as its policy asks), roughArea (the area sent: a box
  around the map's centre snapped to a grid), parsePlaces (its answer checked, anything odd left out), config.ts
- `map/` the real map's pieces from OpenFreeMap: mapStore (zipped and encrypted under random ids, an encrypted list of
  what each holds, when last seen; memory only when temporary), mapNetwork (4 at once, screen first, waits after
  failures, the current build), loadPiece, loadMapFile, mapWorld (the world's first levels, once), config.ts
- `compression/` zip/unzip (deflate-raw) for files (a big one in zipWorker), relay notes and manual codes; createInflater
  (unzips a received file as it comes)
- `location/` watching the place (watchPlace), distanceMeters, the links (googleMapsUrl, appleMapsUrl, geoUrl: built
  when shown, never saved), config.ts (live durations, how often a live location is sent), liveWatches
- `notifications/` the system's own: noticeAccess, askNotices (from a tap only), systemNotices (show, close, by
  NoticeTag), watchOpenedNotices (a tap on one, said by public/sw.js)
- `sound/` ringtone, playChime (a new message), both on soundEngine (Web Audio, paused when nothing sounds: see the
  comment there)
