# Notes for Claude

A peer-to-peer chat, call and file app that runs only in the browser (React 19 with React Compiler, Redux Toolkit, Vite,
TypeScript), hosted on GitHub Pages at `/web-rtc-chat/`. Browsers connect directly with WebRTC; Nostr relays only carry the
encrypted setup notes; a Cloudflare TURN relay (`worker/`) carries traffic when no direct path exists. README.md
explains the product and its privacy promises; read it before changing anything about what is stored or sent.

## Where things are

```
src/
  ui/         Reusable building blocks. Look here before writing a new button, dialog or field.
                Button, IconButton (caption: a short word under the circle, as in the call panel), Icon (+ paths.ts:
                every icon), Dialog (the browser's own <dialog>, showModal:
                a tap beside, Escape, Android's back or X closes it; busy while working: nothing closes it;
                closeButton={false} when its own buttons have Cancel; onBack for a window that replaces another:
                ← returns, X closes both; a popup over another window gets only X), ConfirmDialog (a yes/no
                question, with an `option` under it such as a checkbox: never the browser's confirm/alert/prompt),
                TextField (its `error` said with it; `autoComplete`: AutoComplete, so password managers know a field),
                Select (the browser's own list, drawn like our fields), CodeField, CopyButton,
                SegmentedControl (radio or tabs; as tabs, `panel` is what they show: role="tabpanel", tabId), Checkbox,
                Menu and MenuItem (every small menu, in a popover: the focus goes in, arrows, Home, End and letters move
                it, Escape gives it back; placeMenu), Hidden (words only for screen readers) with announce (said now,
                wherever the focus is), Status (a line that comes and goes, "Nothing found", said when it does),
                ErrorText (what went wrong, said at once), EmojiPicker (every emoji in Unicode's groups and order, only those this device draws
                (drawableEmojis), tabs that jump to a group and follow the scroll, a search by their words in the
                app's language and English, an emoji put in the search picked at once; loaded when opened),
                MediaVideo (plays a MediaStream), QrCode, QrScanner, Logo, Avatar (a picture, letter or icon),
                MessageMeta (a message's time and DeliveryMark, in the bubble's corner),
                Picture (a picture sent or about to be: with animations off, the first frame of one that moves),
                Rich (a translated sentence with a link, button or bold word inside it, put where each language's
                {placeholder} is), Spinner, Calendar (a month's days in weeks from the first weekday of Formats;
                its title opens the year's months, theirs the years; only the days, months and years given can be
                chosen), Notice (a small box under the chat list, with buttons if any: the update notice, and
                the clock notice, which stays until the device clock is fixed)
  features/   Screens, one folder per feature, with the hooks and helpers only that feature uses.
                app/        Messenger (main layout), useAnnouncements (new messages, the app's notes and calls said
                            to screen readers: arrivedSince), Sidebar, EmptyPane, UpdateNotice, ClockNotice (the device clock far
                            from the world's: clockOffText), OtherTabScreen, the back gesture's hooks (useBackToList,
                            useBackFromArchive, useBackFromPick: selected messages or chats, its pop kept from the
                            others)
                setup/      SetupScreen, UnlockScreen, ProtectionPicker
                settings/   SettingsDialog (rows in groups, each opening its own window), SettingsLink (such a row:
                            its title, what is set now), PrivacyDialog (ProfilePrivacy: each part of our profile seen by
                            My contacts or Nobody, chosen in a small window; SeenSection: Tell contacts when I read
                            their messages; FilesSection), ProtectionDialog (Change
                            protection, Lock now), ChatsDialog (StorageSection, Back up, Restore, Delete everything),
                            CallsDialog (Echo guard), ConnectionsDialog (relays, Connect manually), AppearanceDialog (theme, higher
                            contrast, animations: each System or chosen, by Choices), MapsDialog (drawn or real map, the saved map's size and Clear), FormatsDialog (time, date, digits: choices named by what they write, Custom's
                            PatternField: only pattern letters and separators, typed or tapped; the week's first day:
                            a Select, Automatic or any day) -> ProfileDialog
                            (loaded when opened: PictureSection, InfoSection with first and last name, the mood's
                            MoodField at the name row's end: a square opening the EmojiPicker, with Remove mood,
                            PhoneField, CountryDialog
                            and BirthdayField), FilesSection (Skip files I already have; not in Temporary mode),
                            LegalDialog
                            (LEGAL.ts: the keys of the disclaimer and privacy text, whose English in en.json is the one
                            that applies; other languages show a note and Show original)
                backup/     ExportDialog, ImportDialog, BackupProgress (covers the app while one runs)
                contacts/   AddContactDialog (invite / join), ContactList (the chat list, with the archived contacts' view:
                            chatList's order), NotesRow (Notes, always the first row),
                            ArchivedRow, ContactRow (a tap opens; held with a finger, Ctrl- or
                            Cmd-clicked, or its menu's Select: ticked), ContactMenu (Select, then contactActions),
                            ChatPickBar (in the sidebar header's place while chats are selected, `ui.chatPicking`:
                            Mark as read, Archive, Delete chat as buttons, the rest in its menu), ContactActions
                            (contactActions: what one chat or several offer; useContactActions: doing them, asking
                            first through RemoveChatDialog, BlockDialog, DeleteContactDialog, RenameDialog, each for
                            one or several), SafetyPanel, ContactsDialog (everyone A to Z with a search:
                            matchesContact), dialogs
                chat/       ChatPane, Conversation, ChatHeader, MessageList, ForwardDialog (Notes and contacts
                            ticked, a note, Show as forwarded), Composer (its ComposerHandle: files dropped
                            on the Conversation; the text being written kept per chat while another one is open,
                            `ui.drafts`, never saved, forgotten with the chat: `chatForgotten`), MessageBox (the box
                            a text or caption is written in: grows, Enter sends with a keyboard), SendFilesDialog
                            (files chosen, pasted or dropped before they go: each can be left out; the composer's text
                            is their caption), FileBubble (a tap on the file:
                            openFile, a new tab only for the types viewableType allows, else downloadFile; beside it,
                            on the bubble: the menu with Open, Download, Reply, Forward, Delete; shortFileName:
                            a name over 100 characters cut in the middle, its end and extension kept, with Show more
                            under it), MessageText (a text over LONG_TEXT_LINES lines shows them and Show more; its
                            words marked data-text; `lit`: a reply's part gone to, Show more opened for it), ShowMore
                            (the button for both), useSeenOnScreen (their messages on screen in a visible tab are
                            seen: SEEN_SHARE of them), useChatPages (MessageList's loaded
                            stretch, pages read PRELOAD_SCREENS early, the scroll kept, goTo with a part to light up,
                            toNewest), DateDialog (a day label's calendar: chatSpan, chatPeriods, findDay),
                            ReplyQuote (one line; a part: a quote mark, in a bubble up to three lines; "earlier
                            version" for a reply written before an edit), ReplyBar, EditBar (in its place while one of
                            ours is edited, `ui.editing`: the Composer's box holds its words, ✓ saves),
                            PinBar (the pinned messages under the header, pinnedMessages: our own and the shared ones,
                            each once, newest first, a line each in a window of PIN_MARKS that slides with the one shown; a tap goes there and moves on; drawn by MessageList into
                            Conversation's slot under the header, above the banners),
                            Reactions (the chips under a message: a tap on ours takes it away, on theirs reacts the
                            same), ReactionDialog (the EmojiPicker, from the menu's +), MessageMenu (the quick
                            reactions, QUICK_REACTIONS, above the actions), MessageList's double tap (menuTap: a tap's
                            menu waits doubleTaps.wait() for a second tap, which reacts with DOUBLE_TAP_REACTION;
                            doubleClick: the browser's own, also a slower one by the system's setting, which makes the
                            wait grow; doubleTaps: the last DOUBLE_TAPS_KEPT, in memory only),
                            PickBar (in the header's place while messages are selected, `ui.picking`: Copy (copyText),
                            Forward, Delete; useBackFromPick: the back gesture ends it),
                            SelectionReply (Reply to selected words above the field while words of one message are
                            selected: selectedWords reads the selection, trimPart; kept from pointerdown, as a phone's
                            tap can clear the selection before the click; words under it, as on the newest message's
                            last line, move up above it, the list making room at its end while it shows), config.ts
                language/   LanguageDialog (the app's languages: "On this device" switch at once and can be removed, the
                            others are downloaded first; opened from setup and Settings)
                recording/  voice and round video messages: useRecording (tap/hold/slide logic; without holding, a
                            mouse's click, Enter or the paper clip's items: it runs until Send), RecordButton,
                            RecordingBar, VideoNotePreview, VoiceBubble, VideoNoteBubble
                calls/      CallPanel (controls), CallStage (videos), CallBanner, EchoPrompt, useEchoGuard,
                            useEchoDetector, useCallStats, useCallSounds, useCallStreams (the live streams, read as an
                            outside store)
                notes/      NotesPane (the chat with yourself: ChatHeader without calls, Delete all notes)
                manual/     ManualPane, ManualSetup (connect by copying codes, no relays)
                location/   LocationBubble (one-time and live, always a drawn map; a Google Maps link: with the real
                            map on a tap opens MapWindow, otherwise the device's way (openInMaps): geo: on Android,
                            OpenWithDialog on Apple devices), LocationDialog (watches the place while open and sends
                            the newest; with the real map, a drag chooses another place, or PlaceSearch finds one by its
                            address (Search or Enter only; its places nearest first, with their distances; a pick flies the map there:
                            RealMap's goTo); Share live location turns it
                            into the live one, with a time or until stopped; the drawn map's hint), LocationMap (a drawn
                            map: made-up streets from a seed, no map pictures loaded), MapWindow (a location on the
                            real map: one place per person, live ones moving), MapView (RealMap, or the drawn map
                            with a line saying why: no WebGL, offline before anything was saved), RealMap (loaded
                            when needed, loadRealMap: MapLibre with mapEngine's mappiece:// and mapfile:// read from
                            the saved map, mapStyle.json made by scripts/make-map-style.mjs with colour names that
                            mapColors fills, a palette for each theme, by `state.theme.look`), keepScreenOneDate,
                            prefetch, MapDot)
  core/       Engine code with no React and no Redux in it: it never imports store/, features/, ui/ or hooks/
              (lint enforces it; store/ never imports features/, ui/ or hooks/ either). Types shared by the store and
              the engine live here.
                chat/       messages' types (Message, ChatState, Unread, ForwardMark), config.ts (MAX_TEXT_CHARS,
                            NOTES_KEY),
                            newestAt (a chat's newest message, for the chat list's order),
                            canForward, marksForwarded, forwardedField, copyText (selected messages as plain text),
                            isMessageText
                            (what may be a text or a caption), textOf (a text's words or a file's caption), needsCare,
                            pinReach (how far a message can be pinned), canReact (what can get our reaction),
                            waitingOf, messageIndex and
                            messageById (the one way to find a message by id), peerMessageId,
                            parseReplyTo, parsePart and fitsPart (a reply's part: its words exactly there, not all of
                            it); edits: canEdit, editedOf, makeEdit (what changed, word by word: EditChange), applyEdit,
                            movePart (a reply's part following its words); the lists for quick access (a contact's
                            page): Shelf (media, files, voice, links), shelfOf (the one rule of which list a message is
                            on), findLinks, chatShelves (a chat's lists, worked out once per version of it; the one
                            place to change when chats are read in pages) and store/chat/shelfMessages to select one;
                            stretchOf (the loaded stretch around a message, see ChatState.gaps)
                contacts/   Contact's type, shownName
                settings/   the settings' types and DEFAULT_SETTINGS
                webrtc/     sessions (state.ts holds the live RTCPeerConnections; features never import it, they ask
                            through helpers here: callAudioLevels, connectionStats, remoteStreamOf, localCallStream,
                            overRelayLimitFor, logToSession), data channels, files, routes, parseControl (every
                            control message from the other side is checked here once, before anything reads it;
                            unknown fields dropped; a file's offer, `FileOffer`, with its note: parseNote),
                            parseFileStart (a file channel's first message), awaitedFiles (their files offered, their
                            channel not come yet), config.ts (all timeouts and limits, TURN_FILE_LIMIT,
                            MAX_CONTROL_CHARS, MARKER_KEEP_MS), echoConfig.ts
                signaling/  what goes through relays (types.ts), sealing and invite links
                nostr/      relay pool, mailboxes, listen/publish
                identity/   keys, the encrypted vault (a data key under the protection's key), contacts, settings
                history/    shareContent (a forwarded file pointing to the same content);
                            saved chats through `data`: messages as rows (writeMessages: only those that changed,
                            planMessageWrites: places that only grow), files' content kept once per device
                            (saveFileBytes: fingerprints, savedAs, attachContent; fileIndex: which content each message
                            has), createContentWriter (a received file's bytes, saved piece by piece as they come,
                            or kept in memory or only checked: ContentSink; then attachReceived), loadHistory,
                            historySaver (debounced, one queue; read: a read after everything waiting is saved),
                            mergeRows (rows read put among the loaded messages, the gap marks moved), placedMessages,
                            readChat (a whole chat, page by page), savedFrom / savedPeriods / savedSpan (dates in the
                            saved data), PAGE_MESSAGES, memoryFiles (this session's files), fileIndex (which
                            content each message has, content by fingerprint, the messages using a content, a chat's
                            files: each a map of its own, so no question goes through every file)
                backup/     the .p2pchat file: createBackupWriter / createRecordReader, writeBackup, restoreBackup,
                            scanChats (each chat's count, files and a sample of text, read from the saved data, for the
                            plan and the estimate), openStreamDownload (+ public/sw.js, which streams it to disk)
                tab/        claimTab: one tab at a time (Web Locks)
                worker/     registerWorker: public/sw.js keeps the app's own files (the page network-first, the rest
                            by hashed name; vite.config.ts writes the file list into it at build), the downloaded
                            languages' (their texts and emoji words; keepLanguages tells it which, at start and on a
                            change) and MapLibre's while
                            the real map is on (keepMapFiles), and streams backups
                crypto/     small WebCrypto helpers
                i18n/       the app's languages: translate (placeholders, plural forms by Intl.PluralRules, numbers),
                            AppError (an error meant for the user, carrying a text key),
                            languageFiles (src/locales/*.json, each downloaded only when chosen), loadLanguage,
                            pickLanguage (the device's: navigator.languages, same language and script),
                            read/saveLanguage and read/saveLanguages (the chosen one and those downloaded: saved
                            unencrypted, needed before unlock), languageName (own names built in: ownNames.ts),
                            textDirection, intlFallback (the one check of which Intl parts this browser lacks for a
                            language: dates, numbers, language and country names; those come from the language file's
                            "@intl" words then)
                format/     how times, dates, numbers, sizes, distances and durations are written (makeFormat -> Format, through
                            useFormat or t's values): the Formats setting, stampWithZone (one fixed form with the
                            difference to UTC, for copied messages), patterns (readPattern, checkPattern,
                            formatPattern, withoutYear), formatLocale (the device's region when it speaks the app's
                            language), firstWeekday (Intl's week info, Monday where an older Firefox lacks it; Formats can choose another), Intl's words
                            through intlFallback where the browser lacks them
                theme/      what is chosen (ThemeChoice, ContrastChoice, AnimationsChoice) and what is shown (Look: the names
                            in styles/themes; Motion): lookFor, motionFor, watchDevice (the device's own settings),
                            showLook (puts them on the page), darkLook, readTheme / saveTheme
                storage/    the ONLY folder allowed to touch browser storage (lint enforces it). early.ts: the theme, the
                            one thing in localStorage, as index.html's script reads it before the first paint. kv.ts:
                            what is needed before unlock (meta, deviceKey, languages, dbkey, store: which engine). data.ts: everything
                            else, behind one interface (engineTypes: fixed reads, Change lists written all or nothing;
                            messages, each chat's waiting list, files' rows, values, the map)
                            with two engines: sqliteEngine (sqliteWorker: encrypted SQLite in OPFS, the only importer
                            of vendor/sqlite3mc, lint enforces it; only its fixed SQL, every value bound, never written
                            into SQL, and checked first) or idbEngine (IndexedDB, each record sealed and bound to its
                            place; chats and messages under keyed hashes) where SQLite can't run (no WebAssembly, not
                            downloaded, no file storage as in private windows). moveData: IndexedDB to SQLite once it
                            can run (resumable): the rows and map behind a screen (`moveSavedData`), then moveFiles
                            moves the files in the background (`moveSavedFiles`, the sidebar's FilesMoving bar),
                            MOVE_PIECES at a time, each batch written to OPFS then deleted from IndexedDB in one locked
                            step (fileOps.copy), alongside new files; fileOps reads a piece not yet moved from
                            IndexedDB meanwhile. fileStore: files' content in 1 MB sealed pieces,
                            through fileWorker (fileOps, on the page without workers): one OPFS file per content with
                            SQLite, IndexedDB otherwise. wipe: both databases and every OPFS file
                turn/, update/, map/fetchMapFile.ts, time/askSource.ts, places/searchPlaces.ts  the only modules allowed
                            to fetch (lint enforces it)
                time/       the app's clock, the ONLY place that reads the device clock (lint forbids Date.now() and
                            new Date() elsewhere): now() (the world's time from checkTime, kept with the stopwatch,
                            performance.now(); the device clock with the saved difference until then), stamp() (a
                            moment; while the world's time isn't known, marked Unsure), checkTime (TIME_SOURCES asked at
                            once, CHECK_WAIT_MS at most, pickAnswer: the fastest that agree), watchClock (the device
                            clock against the stopwatch: a jump), startClock (when to check), clockOff, the difference
                            saved for the next page (saveClock: only while an identity is saved), the last world time
                            known (saveLastWorld / loadLastWorld), config.ts
                places/     finding a place by its address: searchPlaces (Nominatim, one search at a time at least
                            SEARCH_GAP_MS apart, answers kept in memory by search, the site's address as referrer as its
                            policy asks), roughArea (the area sent: a box around the map's centre snapped to a grid),
                            parsePlaces (its answer checked, anything odd left out), config.ts
                map/        the real map's pieces from OpenFreeMap: mapStore (zipped and encrypted under random ids,
                            an encrypted list of what each holds, when last seen; memory only when temporary),
                            mapNetwork (4 at once, screen first, waits after failures, the current build), loadPiece,
                            loadMapFile, mapWorld (the world's first levels, once), config.ts
                media/      recording engine (MediaRecorder, format choice, square crop, waveform)
                compression/  zip/unzip (deflate-raw) for files, relay notes and manual codes; createInflater
                            (unzips a received file as it comes)
                emoji/      one emoji, as a mood or a reaction: isEmoji (the browser's \p{RGI_Emoji}), fitEmoji (as
                            typed in the grid's search, the emoji form added); the grid's data, only text that each
                            device draws with its own font: emojiList.json (Unicode's emoji-test.txt: every emoji in
                            its groups, EmojiGroup, without skin tones, each with the emoji version that added it) and
                            src/locales/emoji/<code>.json (CLDR's name and words of each emoji per language), both
                            made by scripts/make-emoji-data.mjs (run it after adding a language; never edit them by
                            hand), read by loadEmojiList and loadEmojiWords; emojiIndex and searchEmoji (every typed
                            word in the emoji's words, whole words first; inside words for Chinese and Japanese);
                            canDrawEmoji (drawn once on a hidden canvas: in colour and one picture wide) and
                            drawableEmojis (one of each emoji version and kind of flag tested, the others go by it;
                            all shown where the test can't work)
                profile/    our profile: makePicture (photo -> 256 px JPEG data URL), isPicture, isName, isPhone, isAbout, profileHash / infoHash, ProfilePart, isHidden and shownProfile (what
                            contacts get: a hidden part as none), parseProfile (saved or in a backup); phone/ (only in
                            ProfileDialog's chunk):
                            libphonenumber-js/mobile checks and spacing, country-flag-icons flags, guessCountry (time
                            zone, then language; TIMEZONE_COUNTRIES is made by scripts/make-timezones.mjs)
                location/   watching the place (watchPlace), distanceMeters, the links (googleMapsUrl, appleMapsUrl,
                            geoUrl: built when shown, never saved), config.ts (live durations, how often a live
                            location is sent), liveWatches
                sound/      ringtone (Web Audio, paused when nothing rings: see the comment there)
  store/      Redux: one folder per slice (app, contacts, sessions, chat, call, invites, manual, ui, settings,
              profile, backup, theme), thunks/<area>/ for everything with side effects (thunks/pin/: pinMessage,
              unpinMessage, receivePin, sendPinChange; thunks/reaction/: reactToMessage, receiveReaction,
              sendReaction; thunks/seen/: seeMessages, markChatsRead, tellSince, sendSeen, receiveSeen), persistence.ts saves
              contacts, settings,
              chats, files and what is unread as they change. chat/: chatSlice.ts joins messageReducers,
              editReducers, locationReducers, fileReducers, unreadReducers (with seeUpTo), seenReducers, pinReducers (changePins, forgetPin) and reactionReducers, with the helpers they share (track,
              untrack, pushMessage, linked, unlink, removeMessage, …), timesSettledReducer. thunks/session/: the
              glue between a connection and the store (createSession, wirePeer, bindChannel, handleControlMessage,
              receiveBatch, receiveChange, batchConfirmed, peerQueue, markersAfterOpen). thunks/time/: startTime, timeChecked, settleTimes. thunks/pages/:
              reading more of a chat (readSaved, loadOlder, loadNewer, loadAround, loadMessages) and the questions
              about a whole chat (chatPeriods, chatSpan, findDay, partlyLoaded).
  locales/    The app's text: en.json (built in, the keys' source) and one file per language, named by its code
              (ru.json, pt-BR.json), checked against English at build (scripts/check-locales.mjs). glossary.md: the
              fixed word for each of the app's ideas in each language. "@intl" in a file: CLDR's dates, numbers and
              names for browsers that lack them (Chrome for Azerbaijani), written by scripts/make-intl-words.mjs
              (also src/core/i18n/ownNames.ts): run it after adding a language; never edit them by hand. emoji/:
              each language's emoji words (see core/emoji), downloaded with the emoji grid, kept with the language.
  hooks/      Generic hooks (useT, useFormat, useRtl, useElapsed, useFullScreen, useToday,
              useHasKeyboard, useRoving (many buttons as one Tab stop, arrows between them)). Feature hooks live in their feature.
  utils/      Generic helpers (cx, rem, capitalize, startOfDay, periodStart and periodAfter (a day, month or year:
              Period), formatLastConnected, hasKeyboard, trackWindowHeight, nextByArrow, giveFocusBack, plainText
              (letters without case or accents, for searches)).
  styles/     The app's look (global.css brings all of it in): colors.css (the core colours, gray-0 … red-100: only the
              themes use them), themes/ (one file per theme: the same list of names in each, by what they are for:
              surface-…, text-…, fill-…, stroke-…, theirs-… and mine-… for the bubbles, map-…), sizes.css (corners,
              space, text, what a finger hits, motion, layers: the same in every theme), motion.css (animations off),
              focus.css (the one outline of what the keyboard is on), forced.css (the system's own colours for every name:
              Windows' high contrast), media.css (what lies on a photo, a video or a map), choices.css (circles and tick
              boxes, drawn here: Safari's own can't be seen on a dark page).
  vendor/     Code from others kept as released: sqlite3mc (SQLite3 Multiple Ciphers' WebAssembly build, fetched and
              checked by scripts/get-sqlite.mjs; its README says the version and how to update).
```

Imports are relative (`../../ui/Button/Button.tsx`), with the file extension.

## How the main flows work

- **Start:** `App` → `initApp` thunk → `startLanguage` (the saved language or the device's, its file loaded before
  the first screen) → `claimTab` (a second tab waits) → `startTime` (the world's time asked, see Time) → setup,
  unlock or (no protection) straight in → `loadSavedChats` → `afterUnlock` starts listening on the Nostr mailboxes.
- **Connecting to a contact:** `connectContact` creates a session (`store/thunks/session/createSession.ts`), sends a sealed,
  signed offer to the contact's daily mailbox (`core/signaling`, `core/nostr`); `receiveOffer` / `receiveAnswer`
  answer it. Once the data channel opens, `sessionOpened` checks the route (direct or TURN) and starts
  `watchPaths`, which moves to a better path or rescues a broken one.
- **Moving a call off TURN** (`store/thunks/move`): during a call, a direct path isn't searched on the call's own
  connection (it could drop the call). The impolite side opens a second, direct-only connection (`createMoveLink`),
  tests it, then the call's tracks, control channel and remote stream move to it (`swapLink`; the session object
  stays, so code that reads `session.peer` follows). The old connection stays idle for a while to go back to
  (`moveBack`). `wirePeer` handles both connections' events: only `session.peer` acts on the session.
- **Batches** (`BatchSignal`, `KeptSignal`): everything that changes the chat on their side (texts, locations and
  their stops, files' offers and withdrawals, edits, deletes, pins, reactions, read marks, Delete chat) goes over the `control`
  data channel in numbered batches, never alone: `sendKept` puts it in the session's `outbox`, and `sendBatches` sends
  the outbox once the running code is done, so what is sent in one go (`sendPending`, `deleteMessages`) is one batch
  and a single text waits for nothing; more than `MAX_BATCH_BYTES` goes in several (`splitBatches`). They make every
  change in order (`receiveBatch`, `receiveChange`), save the chat once and **only then** answer with one `Ack` and
  the batch's number (`saveChatNow`): what we show as ✓✓ is on their device for good. If anything couldn't be made or
  saved, there is no Ack. `session.unconfirmed` keeps what each batch carried; the Ack takes exactly that off
  (`batchConfirmed`, `changesDelivered`), so what we changed since (another reaction) still goes. Numbers belong to
  one connection; what wasn't confirmed when it closed goes again as the next one opens (`sendPending`, before
  anything new, so edits never come out of turn), and a copy changes nothing. A new kind of change needs only its type
  in `KeptSignal`, its check in `parseControl`'s `kept`, its case in `receiveChange` and `changesDeliveredReducer`.
- **Chat text** and everything else on the `control` channel is JSON (`ControlMessage` in `core/webrtc/types.ts`).
  What comes on it goes through `parseControl` first (in `handleControlMessage`): a message that is too long
  (`MAX_CONTROL_CHARS`), of the wrong shape or with a wrong field is dropped whole (in a batch, only the wrong change),
  and handlers trust what they get. A text is at most `MAX_TEXT_CHARS` and never only spaces and new lines (`isMessageText`: the
  composer and `sendMessage` stop there too). Their batches are handled one at a time, in the order they came
  (`peerQueue`). **Files** are each a message of their own: first offered on the control
  channel (`FileOffer`: name, size, type, note, caption, reply; `uploadFile` sends it before anything else, so files
  sent together keep their order), where the receiver puts the message at once (`receiveFileOffer`), then their
  bytes come on a data channel of their own (`sendFile` / `receiveFile`, its first message `FileStart`: the id, the
  fingerprint, `packed`). An offer withdrawn (`FileStop`: missing on the device, too big for the relay, Don't send)
  takes it away on their side. They show in `SendFilesDialog` first, and its caption (`FileMessage.caption`, the
  same rules as a text, refused whole otherwise; never on voice or video messages) goes with the first one that
  goes, as a reply does (`sendFiles`), in the order chosen. Text-like files are zipped first
  (`core/compression/packFile.ts`). Over TURN only files up to
  `TURN_FILE_LIMIT` (10 MB, counted zipped) go, checked on both sides. A received file is unzipped and saved as it
  comes (`createInflater`, `createContentWriter`), never whole in memory; its size must be a whole number, and more
  or fewer bytes than announced (also unzipped) or a wrong fingerprint make it damaged and remove what was saved.
  Out of room: `FileError.NotSaved`.
- **Zipping** (`core/compression`, the browser's own deflate-raw): files as above, the notes sent through relays
  (`sealEnvelope` / `openEnvelope`) and the manual codes. Always before encrypting; unzipping is size-capped.
  Chat text is not zipped: it is too short to gain anything.
- **Calls** use media tracks on the same connection; call control (`invite`, `accept`, `state`, `echo`, …) goes
  over the control channel and is handled in `store/thunks/call/receiveCallSignal.ts`. Switching cameras replaces
  the track on the senders (`replaceCamera`, no new offer); turning the camera on in an audio call or after an
  audio-only answer (`startCamera`) adds a track, which sends a new offer. `call.cam` is our camera on and sent,
  `remoteCam` theirs (their call state; at first what the call's kind says); an audio call shows as a video one while
  either camera or screen is shown.
- **Route shown** (`checkRoute`): through TURN if either end of the selected path is the relay. Their relay address
  can look ordinary to us ("prflx"), so each side tells the other about its own end (`ControlType.Route`). The chat
  header shows it as the Connection log button's icon (link or cloud).
- **Last connected** (`Contact.lastConnected`, `noteConnected`): set when a contact's connection opens, when it
  closes, and every `LAST_CONNECTED_EVERY_MS` while open (from `watchPaths`' minute check), saved with the contacts.
  The header shows "online" or `formatLastConnected` (calendar days, weeks, months, years). Only what this device
  saw: nothing is sent for it.
- **Profile** (`store/thunks/profile`): ours (first and last name, picture, mood as one emoji, phone as
  "+994501234567", description, birthday as "2001-02-28" or "--02-28" without the year) is in the `profile` slice,
  saved like the settings but put in backups (Info record). When a contact's connection opens, or we change ours, we
  send two hashes (`ControlType.Profile`): the picture's, and the rest's together (`profileInfo`). For each that
  differs they ask by that hash (`ProfileAsk`) and we send that part. Both go by `shownProfile`: a part hidden
  (`ProfileState.hidden`, `ProfilePart`: the name is first and last together; Settings → Privacy, Nobody) is sent as
  none, so their device removes it as it does a removal and can't tell it from one never set; `setHidden` tells
  everyone connected, the others hear it when they connect.
  The same for every contact (per contact waits for a contact's own page, see TODO). A restore brings back the
  backup's choices only with the parts it brings back (`restoredProfile`). Theirs is `Contact.firstName` / `lastName` /
  `picture` / `mood` / `phone` / `about` / `birthday`; the mood is shown after their name in the contact list and the
  chat header. `Contact.name` is ours for them, '' when we left it empty: then their own name is shown (`shownName`;
  `contactName` says "New contact" until it comes).
- **Locations** (`store/thunks/location`): a `Location` message, sent like a text (`ControlType.Location`,
  resent by `sendPending` until confirmed, in its latest state). For a live one that is its start, with the time left (`live`, ms, so
  clocks needn't agree; 0 if it already ended, then it shows as ended). Once the start is confirmed, each move or
  heartbeat is a `LocationMove` (`moveOurLocation`): id and place only, not in a batch, a lost one replaced by the
  next. An early stop is a `LocationStop` (`stopLiveLocation`), resent until confirmed, while `stopUntil` (until the
  other side would end it anyway). Moves and stops only change their running live location
  (`runningPeerLocation`): an unknown id, another kind, an ended one or a marker is ignored, so a deleted one never
  comes back. Ours follows `watchPosition` (`startLiveLocation`) while the app is open; after a reload it ends
  (`fromStored`, its stop waiting). One shared until stopped (`open`) has its end moved to `LIVE_OPEN_MS` past each
  move, on both sides, so it lapses there if ours goes quiet.
- **Voice/video messages** are files with a `note` (type, duration, waveform) in their first message.
- **Replies** (`ReplyLinks`): a reply has `replyTo` (the id it answers), the answered message has `replies`; ids
  travel (`replyTo` on a text, `LocationSignal` or `FileOffer`, in the receiver's ids: `toTheirId`), and each side
  draws the quote from its own chat. A reply to some of a message's words (of a text or a caption) also has `part`
  (`ReplyPart`: a copy of the words and where they start, `at`, in UTF-16 units; it travels next to `replyTo`,
  `replyField`): the words are chosen by selecting them (`SelectionReply`, trimmed; all of it is a reply to the whole
  message), and its quote shows the copy. The chat slice links them as a message joins (`linked`: if the original
  isn't there, it joins as a normal message; a part stays only if `fitsPart`: exactly there in our copy and not all of
  it, else it answers the whole message) and `unlink`s them when either is deleted (the part goes with the link). The
  reply being written is `ui.replying` (`Replying`: the id and the part); whatever is sent next takes it
  (`takeReply`, the part only while it fits). `canReply`: not our files before they are sent, not ours given up on. A
  tap on a part's quote lights its words up (`goTo` with the part, MessageText's `lit`), else the bubble flashes.
  A reply also has `version` (the answered message's edit number then, see Editing; it travels next to `replyTo`).
- **Editing** (`Edits`, `store/thunks/chat/editMessage`): our texts and captions (`canEdit`: not the app's notes, voice
  or video messages, a file without a caption, one shown as forwarded; not in a blocked chat), at any time, no old
  words kept. The menu's Edit puts its words in the box (`ui.editing`: the id, and the box's text from before, given
  back when it ends: ✓, X, Escape, a reply started (`replyStarted`), the message deleted (`deleteMessage`)); starting
  an edit ends a reply for good. ✓ makes an edit (`makeEdit`: the changes, word by word, of identical words next to
  one the first kept) numbered after the last (`edited`, `editedAt`), applied by `messageEdited` (`applyEdit`; changes
  that don't fit, or leave no words, change nothing) and kept in `edits` (`EditStep`) until confirmed: sent now as
  `ControlType.Edit` and by `sendPending` until confirmed (that drops those up to it). `receiveEdit` makes theirs when
  it is the next one; one made already, or whose message isn't here (a message that comes later comes as it is now,
  with `edited` on the Text or FileOffer), changes nothing. Ours that never left (◷) only
  takes the new words: no number, nothing sent. The same step moves the places of the replies to some of its words
  (`movePart`, those not loaded read first: `loadMessages`): a change before them moves them, one after them doesn't,
  one inside them drops `at` (the quote keeps the words; a tap only goes to the message). A reply written before an
  edit came (`version` below `edited`): its part joins without `at` (`linked`), and a reply to the whole message says
  "earlier version". The bubble says "edited" and when (`MessageMeta`).
- **Pins** (`ChatState.pins`, `Pins`, `store/thunks/pin`): per chat two lists of message ids, ours alone (`mine`,
  never sent) and the shared ones (`shared`), shown together by `PinBar` (`pinnedMessages`: each once, the chat's
  order, newest first). The two sides' shared lists can differ: only changes travel, never the lists. Pin (the menu,
  `messageActions`' `pinActions`) asks with "Also pin for everyone" only where `pinReach` is `Everyone` (theirs, ours
  ✓✓, our file once Done) and we can send (not blocked); ours on its way (✓) is pinned here at once; ◷, ↻, the app's
  notes and markers can't be pinned. A message in `mine` only also offers Pin for everyone. Unpin takes it out of both
  lists and asks with "Also unpin for everyone" only for a shared pin: the box decides whether the change is sent. A
  change for everyone (`ControlType.Pin` / `Unpin`, the id in their terms: `toTheirId`) waits in `Pins.sending` (the
  last per message) until that same change is confirmed, sent now and by
  `sendPending`, and `connectWaiting` connects for it. `receivePin` changes only our `shared`
  (`peerPinned`: one we don't have, a marker or a note isn't pinned). Deleting a message
  (`messageDeleted`, `peerFileWithdrawn`) takes it out of both lists and its waiting change (`forgetPin`); Delete chat
  takes them all. Saved in the chat's record (`StoredChatInfo.pins`, `chatInfoData`), the pinned messages loaded at
  unlock with the waiting ones (`keepPins` checks what was saved); backups carry `mine` and `shared` (Pins record),
  not the changes still to send.
- **Reactions** (`Reactions` on a text, file or location: `mine`, `theirs`, `telling`; `store/thunks/reaction`): one
  emoji each per message (`isEmoji`), or none. Offered where `canReact` (`pinReach` is `Everyone`) and we can send (not
  blocked): the menu's quick ones and +, the chips, a double tap. Ours (`reactToMessage`, `messageReacted`: the same one
  again changes nothing) goes as the whole reaction, never a change (`ControlType.React`, the id in their terms:
  `toTheirId`, `e` '' for none), and `telling` keeps the message on the waiting list (`needsCare`, either side's
  message) until that same reaction is confirmed (an older one's confirmation leaves a newer one waiting); `sendPending` sends it again after the message, `connectWaiting` connects for it. `receiveReaction`
  (the message loaded first) changes only `theirs` (`peerReacted`: one we don't have, a marker or a note gets none). Saved with the message, so backups carry them (`validMessages`); deleting
  the message takes them; forwarding and copying leave them out.
- **Selecting messages** (`ui.picking`, not saved; `selectConversation` ends it): the menu's Select, a long press
  beside a bubble (a finger) or a click beside it (a mouse) starts it (`MessageList`'s `rowDown` / `rowClick`); then
  any click on a message's line ticks or unticks it and goes no further (no menu, reply, swipe, opening or playing),
  and unticking the last ends it. `PickBar` takes the header's place: Copy (`copyText`: in the chat's order, each
  one's `stampWithZone` and who wrote it (our profile name, else "Me"), then its words or what it holds in brackets;
  the app's notes left out), Forward (only while each `canForward`; `forwardMessages` in the chat's order, one note
  after them), Delete (one question; Delete for everyone only when each is ours, then only for those
  `deletesForEveryone` allows: `deleteMessages`). X, Escape and back end it (`useBackFromPick`).
- **Selecting chats** (`ui.chatPicking`, not saved; starting it ends `ui.picking` and the other way round): a chat
  menu's Select, a long press on a row (a finger, `HOLD_MS`) or a Ctrl- or Cmd-click starts it; then a tap on a row
  ticks or unticks it and opens nothing, and unticking the last ends it. Only the list shown counts (the archived
  view or the other): the Archived row and the archived view's back button wait meanwhile. `ChatPickBar` takes the
  sidebar header's place with everything a chat's menu does (`contactActions`, `useContactActions`, shared with
  `ContactMenu`): an action that turns something on (favourite, archive, block) while any lacks it, for those; its
  opposite once all have it; Rename for one only. Each question names the chat when there is one and counts them
  otherwise (plural forms). Anything done, X, Escape and back end it (`useBackFromPick`).
- **Forwarding** (`forwardMessages`, from the message menu's Forward, `PickBar` and `ForwardDialog`): what `canForward` allows
  (not the app's notes, not a file whose content isn't here) goes to Notes and each contact ticked (not blocked) as a new
  message of ours at the end of that chat, sent like any other (`sendMessage` / `sendLocation` with `Forwarding`, which leaves
  `ui.replying` alone; `forwardFile`), with no reply link; a live location goes as its last place, once. A forwarded
  file points to the same content (`shareContent`: the saved row, or this session's file in memory), so nothing is
  copied, and its sender answers `have`. The window's note follows it in each chat as a text of its own. The mark
  (`ForwardMark.forwarded`, only ever `true`; on `Text`, `LocationSignal` and `FileOffer`) is put on when the box is
  ticked and the message is theirs or was forwarded already (`marksForwarded`): never on our own words, never who wrote
  it. The bubble shows "Forwarded" above its content.
- **Sending and deleting** (`store/thunks/chat`): ours is `pending` until confirmed (see Batches), `sent` while the open connection
  took it (cleared by `connectionLost`), `tried` once one did: ◷ / ↻ / ✓ / ✓✓, and a green ✓✓ once read (see Read marks; `ui/DeliveryMark`); only ◷ offers
  "Don't send". `app.online` follows the browser: offline, `connectContact` doesn't try; back online and after
  unlock, `connectWaiting` connects every contact with something waiting. `sendPending` resends texts, locations
  (a live one's start) and `FileStatus.Waiting` files (`uploadFile`, from the start, bytes saved when chosen), until
  they are confirmed, however long: there is no time after which ours stop going. A file that failed (missing on
  the device, too big for the relay) offers Send again (`sendAgain`, to the end). `deleteMessage` is Delete
  / "Don't send": theirs leaves a `MessageKind.Deleted` marker, so copies are dropped (a file copy is just
  confirmed), until a connection that opened after it has been open `MARKER_KEEP_MS` (`markersAfterOpen`,
  `markersPassed`: their copies come as it opens; a copy of a file waits for its channel, `awaitedFiles`); our live
  location keeps its unconfirmed stop in one, until `stopUntil` (its `until`). `deleteMessage(…, everyone)` is
  Delete with "Delete for everyone" ticked (`ConfirmDialog`'s `option`; offered by `deletesForEveryone`: only ours,
  at any time, not while blocked): ours leaves a marker with `tell`, whose
  `ControlType.Delete` is sent now and by `sendPending` until confirmed (that takes the marker off); `receiveDelete`
  runs `deleteMessage` on their side, so they keep the usual marker. Its id
  is ours, `p.` on their side, so it can never name one of their messages. Nothing shows where it was.
- **Order and time** (`core/time`, `pushMessage`): every message joins its chat at the end, ours when written,
  theirs when it arrives, with `stamp()`'s time, never before the one above it (a time stamped earlier stays in
  `unsure.at`); nobody's clock decides the order and nothing carries a time across. `now()` is the world's time:
  `checkTime` asks `TIME_SOURCES` (Cloudflare's trace, jsDelivr's Date header through Fastly, G-Core and Cloudflare,
  timeapi.io) at once and takes the fastest that agree (`pickAnswer`), at start, back online, after a while hidden,
  when `watchClock` sees the device clock jump, every `RECHECK_MS`; then it is kept with the stopwatch. The
  difference to the device clock is saved in kv (`clock`, `saveClock`: only while an identity is saved, so the setup
  screen, temporary identities and Delete everything leave nothing), the last world time known in the data
  (`ValueName.Clock`).
  While the world's time isn't known a stamp is `Unsure` (its page, stopwatch time, `low`: the last world time
  known) and the message waits (`needsCare`); once it is known, `settleTimes` / `settledTimes` give each its time:
  exact from the stopwatch on the same page with no jump since, otherwise boxed between the world times and its
  neighbours (`keptInOrder`: one written a year ahead goes back to its day). So a chat's times only go forward, and
  the day labels show wherever the day changes (`listMarks`). `app.clockOff` and `ClockNotice` say when the device
  clock is more than `CLOCK_OFF_WARN_MS` off. Time zones are untouched: only the UTC number is the world's.
- **Waiting list** (`ChatState.waiting`): per chat, the ids of the messages that still need something done
  (`needsCare`: ours not confirmed, our files still to go, live locations running or with a stop to send, markers).
  Every reducer that adds, changes or removes a message puts it on or takes it off (`track`). `messagesExpired`
  (every minute), `sendPending`, `connectWaiting`, `connectionLost` and `startLiveLocation` look only at it
  (`waitingMessages`, oldest first), never at the whole chat. It is saved with the chat's messages in the same write
  (`ChatSnapshot`, `ChangeType.SetChatInfo`: the chat's own record, with what is unread), read back at unlock (`keepWaiting`, its messages loaded with it), and worked out from the messages
  only when a backup is restored (`waitingOf`).
- **Blocking** (`blockContact` / `unblockContact`, `Contact.blocked`, `isBlocked`): ends a call and closes the
  connection (`disconnectContact`, shared with `deleteContact`), then `refreshMailboxes` skips their mailboxes and
  `connectContact` returns at once; `handleSignal` and `sessionOpened` drop what slips through (`isCutOff`). Nothing
  is sent to them, but for the request of Block with Delete chat and Delete for everyone ticked (Delete chat alone: `blockContact`, then
  `removeChat`): while `Contact.clearChat` waits, `isCutOff`
  is false, so they are still listened to and connected to, `sessionOpened` sends only the request,
  `handleControlMessage` hears only `Ack` (and Sdp, Ice), and `chatDeleteConfirmed` then closes the connection. The chat shows a bar with Unblock instead of the composer (`Conversation`'s `closed`), and its messages offer
  neither Reply nor Send again. Kept by a new invite from them (`saveContact`) and in backups.
- **Archiving** (`Contact.archived`, `archivedSet`, from the contact's menu): only the list changes. `ContactList`
  leaves archived contacts out and shows `ArchivedRow` (their unread counts together, `useArchivedUnread`); it opens
  them in the sidebar (`ui.archiveOpen`, not saved; `useBackFromArchive` gives it a history entry under a chat's, so
  the back gesture closes the chat first). Messages, calls and unread work as before; nothing is sent. Kept by a new
  invite from them (`saveContact`) and in backups.
- **Chat list and Contacts:** the sidebar (`ContactList`) lists chats, not contacts: a contact's row shows only while
  their chat has messages (`hasMessages`: a deleted message's marker doesn't count) or is open. `chatList` orders
  them by their newest message (`newestAt`, newest first; the open one without messages on top), favourites as their
  own group above the others; nothing is saved for the order, and rows can't be dragged. Everyone is in
  Contacts (`ContactsDialog`), which opens their chat; a new contact's chat opens by itself after the invite
  (`acceptRequest`, `acceptReceivedInvite`). **Delete chat** (`removeChat`, the contact's menu, asked first) closes
  the chat if open and deletes its messages (`clearConversation`: files coming or going stop too), and the reply being
  written, so it leaves the list; the next message either way brings it back. No flag is saved for it, and nothing is
  sent. With **Delete for everyone** ticked in its question (`deleteChatForEveryone`; `block` when both boxes are ticked in Block's) it
  does that, then `ControlType.ChatDelete` with a request id kept in `Contact.clearChat` until confirmed
  (`chatDeleteConfirmed`); `sessionOpened` sends it first (`sendChatDelete`), before anything
  written after it. `receiveChatDelete` runs `removeChat` on their side, theirs and ours, without asking, and keeps
  the request's id (`Contact.clearedBy`) so a copy sent again deletes nothing new.
- **Notes** (`NOTES_KEY`, `features/notes`): the chat with yourself, a key of its own like the manual connection's, not
  a contact: no keys, no mailbox, never a connection. It is saved like a contact's chat: whatever saves, loads or reads
  saved chats asks `isSavedChat` (Notes or a contact), never the contacts' list, and `loadHistory` must be given it
  (it deletes the saved chats it isn't given). `reachOf` says how far what is done in a chat goes (`ChatReach`: `Closed`
  for a blocked contact, `Here` for Notes, `Everyone`); the menus, questions and marks go by it. What is added there is
  done at once: texts and places never `pending`, files `Done`, so nothing waits (`needsCare`), nothing connects, there
  is no delivery mark; an edit only changes the words (no number, no "edited"), a pin is ours alone, deleting leaves no
  marker, no reactions, no live location. `NotesRow` is always the list's first row, also while empty, with no menu, and
  can't be selected with other chats; the header's Delete all notes (`clearNotes`) empties it. Forwarding offers it
  first, but from Notes itself. In a backup it is `BackupInfo.notes` (it has no Contact record), left out when empty; a
  restore replaces the device's (the window says so), and no contact in a backup may have its id (`validContact`).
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
- **Read marks** (`SeenMark`, `ChatState.telling`, `store/thunks/seen`): each message on its own, never "up to here".
  Theirs seen here (`seeUpTo`, as `from` moves) go on the chat's `telling` list with `messagesSeen` / `chatsRead`'s
  `tell`, sent at once (`tellSince`) and by `sendPending` until confirmed (`ControlType.Seen`, a kept signal: ids in
  their terms, at most `MAX_SEEN_IDS` in one); nothing to a blocked contact until unblocked. It alone never makes the
  app connect. `receiveSeen` (the messages loaded first) marks ours `seen` (`peerSaw`: not a marker), a green ✓✓ once
  delivered (`metaFor`). `settings.tellSeen` (Settings → Privacy, `SeenSection`, on by default) off: `tell` is false,
  so what is seen meanwhile is never on the list and never told, and turning it off empties the lists
  (`tellSeenChosen` in `chatSlice`); nothing says that it is off, and theirs still shows. `telling` is saved in the
  chat's record, not in backups; `seen` with its message, so also in backups; so is the setting (`BackupInfo.tellSeen`:
  a restore only ever turns it off). Delete chat clears both. A message's `at` is
  ms since 1970 (UTC), shown in the device's time zone; the list puts each day's messages in a group with its label
  (`listMarks`, `formatDay`, `useToday`), which sticks at the top only while its day is in view.
- **Echo guard:** the side that hears its own voice back (`useEchoDetector`) sends `echo`; the other side is asked
  (`EchoPrompt`) and its `useEchoGuard` turns the microphone off while they talk. Both only read
  `getStats()` levels: no Web Audio during calls (it breaks phones' echo filters).
- **Nothing a user writes is ever stored on a server or relay.** The device may store anything the app needs,
  encrypted with the vault key (`core/identity`, through `core/storage/data.ts`; SQLite's file under its own key
  sealed with the vault key): the contacts, our key for each contact, device settings, the profile, the map and the
  chats (`core/history`: messages, files, what is unread). Temporary identities
  and the manual connection save nothing. Settings are per device: never synced, never in backups, but for
  `tellSeen` (see Read marks).
- **Vault key:** `vault.vaultKey` is a random data key; `StoredMeta.dataKey` keeps it encrypted with the passkey,
  passphrase or device key. Changing protection only re-encrypts that (`changeProtection`).
- **Saved chats** (`core/history`): `persistence.ts` schedules a save of each chat whose messages, waiting list or
  unread changed, whatever the action (no list of actions to keep up to date), `SAVE_DELAY_MS` after it, so what
  follows is the same write; what we write or change ourselves (`isOurs`) and what comes from the other side
  (`saveChatNow`, before it is confirmed) is saved at once (`historySaver.saveNow`); `writeMessages` writes only the
  messages whose objects changed (the store never mutates in place) and save differently (`sameStored`: `sent`, a
  file's progress and its `url` aren't saved), each a row (`id`, `pos`, `at`, `data`) of its chat; it only ever
  looks at loaded messages (`historySaver.adopt`: a page read is saved as it is). A new or moved message gets a `pos`
  after the chat's last (messages only join at the end, see Order and time), so no other row is rewritten. The engine
  is chosen when the identity is made (SQLite if it starts in time) and saved in kv (`store`); SQLite's key is random,
  sealed under the data key (`dbkey`). Saved data that can't be opened stops the unlock with the reason. Until every
  chat was read this session (`historyState.loaded`), nothing about the chats is written: if loading fails, the app
  opens with empty chats and `notice.notLoaded` in each. Files are saved on `fileCompleted` from `memoryFiles`. A
  saved file has `url: null`; `useFileUrl` decrypts it when it comes into view. Peer message and file ids are
  prefixed `p.` (`peerMessageId`), so they can't collide with ours and repeats are dropped after a reload too.
- **Files kept once** (`saveFileBytes`): a content's fingerprint is the SHA-256 of its 1 MB pieces' SHA-256s
  (`fingerprints`, `createFingerprinter` as bytes come), saved only inside the encrypted rows (`BlobRow.hash`). Same
  fingerprint and size: the message only points to it (`Attach`); otherwise the content is written first, then its
  row, and content no row names is removed at unlock. The last message that names a content deletes it. Every file is
  sent with its fingerprint (`FileMeta.hash`, `fileFingerprint`) and waits for `go` or `have`: the receiver (once a
  copy it may have and the message it answers are loaded: `loadMessages`) answers `have`
  when this contact and we already exchanged it (`exchanged`: only this chat's messages with that content, from
  `fileIndex.messagesWith`), or when it has the content from anywhere and "Skip files I already have" is on
  (`settings.skipKnownFiles`, off by default: the sender then learns we had it), and `go` otherwise; content we have
  from elsewhere otherwise still comes, checked against the fingerprint and thrown away (`discard`), and a mismatch
  arrives damaged.
- **Pages** (`ChatState.gaps`, `store/thunks/pages`): a chat is loaded in parts. At unlock `loadHistory` reads each
  chat's last `PAGE_MESSAGES` (from its first unread on, if older) and each message on its waiting list. The loaded
  messages are in the chat's order, in stretches with nothing saved between them; `gaps` lists the loaded messages
  with unloaded ones right before them (a stretch's start), so the newest stretch always reaches the end. Reads go
  through `readSaved` (in the saver's queue) and `mergeRows`, which never brings back one deleted but not yet written
  (`positions` knows it) and lets what is loaded win. `pushMessage` adds at the end; `removeMessage` moves
  one to the next message. MessageList shows one stretch (`useChatPages`): `loadOlder` / `loadNewer` a screen before
  its ends, the scroll kept by hand (`overflow-anchor: none`), `loadAround` for a message gone to (a reply's quote, a
  date: `findDay`), and a button back to the newest. Code that needs a message that may not be loaded asks
  `loadMessages` first (a repeated copy, a reply's original, a deleted message's replies); code that needs a whole
  chat reads the saved data (`readChat`, `scanChats`, `chatPeriods`, `chatSpan`), never `conversations`. A temporary
  identity keeps all of a chat in memory and has no gaps.
- **Backups** (`core/backup`, `store/thunks/backup`): `goOffline` (calls, connections and relays stop; `app.paused`
  blocks new ones) → write or read the file → `goOnline`; chats are written from the saved data (`readChat`). The file: magic, format (`BACKUP_FORMAT`; any other is
  refused), a plain header (Argon2id salt, the backup key encrypted with the password), then records (Info,
  Contact… (Notes have none), per chat: Content + Chunk… before the first File that uses it, File (which content), Page…, Pins; then, if
  ticked, Map and MapPiece + Chunk…; End), each encrypted with its index and type bound in. A content held by several
  messages is in the file once. A restore writes the content (deduplicated against the device and the backup) and
  map pieces first, then switches rows, contacts and the map's list in one `data.write`; on the setup screen the new
  identity is created first and saved only then.
- **Keys:** there is no single identity key. Every contact gets its own key pair (`contactKeys`, private halves
  never in Redux): we sign relay notes to them with it, and `Contact.myKey` is its public half.

- **Languages** (`core/i18n`, `src/locales`): every text is a key of `en.json` (words grouped by screen,
  `settings.echoGuard.title`), shown with `const t = useT()` and `t(key, values)`. Whole sentences only; a text with
  a number has the plural forms its language has (`{ "one": …, "other": … }`, picked by `count`); counts with units
  ("3 days ago", "1.5 MB") come from Intl instead. The language is `app.language` (the shown one, its file loaded)
  and `app.chosenLanguage` (null: the device's); `setLanguage` downloads the file if needed (the language shown stays
  meanwhile; a failure is `app.languageFailed`), then switches without a reload or losing anything on screen, and
  sets `<html lang dir>`. English is built in; the device's language is downloaded on the first visit, others when
  chosen (`app.languages`: those on this device, which the worker keeps through updates; `deleteLanguage`).
  Lint stops text written straight into JSX. Numbers, sizes (`{ bytes }`), times (`{ time }`), dates and durations
  are written by the device's Formats setting (`settings.formats`, `makeFormat`, `useFormat`; words always in the
  app's language, Gregorian dates): never `toLocale…` or Intl straight in a component. Text made outside components
  is a `TextRef` (key and values, which may
  be TextRefs too), turned into words where it is shown (`t(ref)`): errors (`AppError`, `errorMessage`), Redux state
  (`app.error`, `sessions.detail`, invites' and the manual connection's errors), the app's notes in a chat
  (`addNotice`, saved as `TextMessage.notice`) and backup results. Why a file failed is a saved enum (`FileError`,
  put into words by `fileErrorText`). The connection log stays in English: it is for bug reports. A sentence with a
  link or bold word inside goes through `ui/Rich`.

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

- `<html data-theme>` (`Look`: light, dark, light-contrast, dark-contrast) picks the theme: `index.html`'s small script
  before the first paint, then `startTheme` / `chooseTheme` (`store/thunks/theme`), which follow the device while a
  choice is System. A part of the page can have a theme of its own by the same attribute (calls are always dark:
  `darkLook`).
- A component's CSS uses only the names of a theme, `sizes.css` and `media.css`: never a colour, a core colour, or a
  test for dark mode. A new colour is a new name in all four themes (`tests/unit/themes.test.ts` checks that they have
  the same names, that nothing else is used, and the contrast of every pair of text and surface: add new pairs there).
- Our bubble gives the ordinary names other values (`.mine` in MessageList: `--text-soft` is `--mine-text-soft` in it),
  so what is drawn in a bubble needn't know whose it is.
- A theme is only a list of names, so custom ones need no change in any component.
- In a palette forced by the system (`forced-colors`) `forced.css` gives every name one of the system's colours; what
  only a pale colour tells apart (an avatar) gets a line there: `--stroke-forced`, or an outline.
- What is chosen in a list has a shade (`--surface-selected`) and a line around it (`--stroke-selected`,
  `--line-selected` wide): none in the ordinary themes, 2px with higher contrast and in a forced palette, where the shade
  is too weak. The keyboard's outline takes its place, as wide: one frame, never two, told apart by its colour (3 to 1).
- `<html data-motion>` (`Motion`: on, off), set with the theme, says if things may move: `prefers-reduced-motion` is
  never used in a style. A transition takes `--motion-fast` or `--motion-slow` (nothing when off); an animation needs a
  `:global([data-motion='off'])` rule (`tests/unit/motion.test.ts`), code reads `state.theme.motion`.

## Accessibility

- WCAG 2.2 AA everywhere, AAA for text with higher contrast. Nothing is told by colour alone.
- Sizes follow the text the browser is set to: `rem` for text and what is around it (`rem()` in code, `Icon` and
  `Avatar` do it), also in width queries; `px` only for lines, corners and gaps. A bar has a least height, never a fixed
  one.
- What can be tapped is at least `--size-tap` (44 px) both ways, or gets it with an `::after` around it.
- Never `outline: none`: `focus.css` draws the outline; `--focus-offset: -2px` where a scrolling list would cut it.
- Everything works by keyboard. A menu is `ui/Menu`; many buttons together are one Tab stop (`useRoving`); the messages
  are one too (`useMessageKeys`, `setTabStops`: the message, then its own links and buttons, up and down between
  them). On a phone messages take no focus: a tap would close the text field's keyboard. What a hold, a drag or a swipe
  does has a button too. After something with the focus goes away, `giveFocusBack`.
- Everything has a name. One seen on a button is in its name (IconButton's caption), so it can be spoken; a picture of
  something named beside it says nothing (Avatar). The open chat is the page's main part (`role="main"`), the list
  without one (on a phone, only one of them shows). `aria-label` only on what has a role, else `Hidden`. A message is an
  `article` named by who wrote it and its bubble; while selecting, a `checkbox` with nothing in it to use (`inert`).
- What changes by itself is said: `announce`, `Status`, `ErrorText`, never a live region made together with its words.
  A field's error goes to the field (`TextField`'s `error`, `FieldNote`), so it is read with it.
- Axe finds nothing on any screen (`scripts/e2e-a11y.mjs`): add a new screen there.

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
- React Compiler (`vite.config.ts`) memoizes every component and hook, so nothing is memoized by hand: no `useMemo`,
  `useCallback` or `memo`. One it can't compile stops the build and the dev server's page (`panicThreshold`), so
  none runs unoptimized unnoticed; the message names what to rewrite (some syntax it doesn't read yet: `try` with
  `finally`, `||=`, `import()` inside a component). Follow the rules of React, never silence `react-hooks` lint: an
  effect that runs once with values of its first render takes them through `useEffectEvent`. While drawing, read
  only props, state and hooks: the compiler keeps a call's answer until its arguments change, so anything that
  changes outside React (the clock, a media query, a live connection's stream) comes through a hook that follows it
  (`useNow`, `useToday`, `useHasKeyboard`, `useCallStreams`, `useSyncExternalStore`), never a plain call.
- Git hooks run eslint --fix on the changed files, the type check and the unit tests on commit.
- Two TypeScripts are installed: `typescript-7` checks the types (`npm run typecheck`), `typescript` (6) is only for
  ESLint, whose TypeScript plugin doesn't read version 7 yet (`npx tsc` may be either: don't use it). Once it does,
  drop version 6.

## Testing

- `npm run build` must pass.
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
- `scripts/e2e-formats.mjs` (same dev server): in Chromium, Firefox and WebKit, patterns, a month next to a day,
  each choice, the device's region, digits, sizes, day labels, Azerbaijani's words where Chrome lacks them; then the
  Formats window, a custom pattern, a chat following a change at once, kept after a reload, countries named in the
  app's language; pass a folder to get screenshots.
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
- The e2e scripts print through `scripts/report.mjs`: only failures (under their section) and one last line with the
  counts. `VERBOSE=1 node scripts/e2e-….mjs` prints every check and note.
- Scripts import `playwright`. In the cloud container it is preinstalled outside the project: link it with
  `ln -sfn /opt/node-tools/node_modules/playwright node_modules/playwright` (never run `playwright install`).
  Firefox and WebKit (Safari's engine) are installed too, by the environment's setup script: use `firefox` /
  `webkit` from `playwright` to check a feature in other browsers. WebKit's ordinary test contexts have no file
  storage (like Safari's private windows), so the app saves in IndexedDB there: a test that needs SQLite, as on a
  normal device, opens its windows through `scripts/newContext.mjs`.
- Tricks: `--use-fake-device-for-media-stream` and `--use-file-for-fake-audio-capture=x.wav` for a fake
  camera/microphone; in the dev server, `await import('/web-rtc-chat/src/core/webrtc/state.ts')` from
  `page.evaluate` reaches the live sessions (e.g. set `session.route = SessionRoute.Relay` to test the TURN limit).

## Working with the owner

- Simple words, short answers, one step at a time. When they only ask a question, answer it and wait; don't
  start changing code.
- No backward compatibility: there are no users yet, so old saved data, links and app versions may simply break.
  Don't write code that reads old formats or talks to old versions.
- Commit and push on `master` only, as EzioMercer, unsigned, with no Co-Authored-By or other attribution.
- Keep README.md (features, privacy), the legal text (`features/settings/LegalDialog/LEGAL.ts`) and TODO.md true
  when behaviour changes.
