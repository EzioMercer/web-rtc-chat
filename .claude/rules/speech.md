---
paths:
  - "src/core/speech/**"
  - "src/store/speech/**"
  - "src/store/thunks/speech/**"
  - "src/features/speech/**"
  - "src/features/recording/**"
  - "src/features/player/**"
  - "src/features/settings/SpeechDialog/**"
  - "src/vendor/tinyasr/**"
---

# Speech as text

What is said in voice and round video messages, and in videos and sound files as captions, written out on the device by
TinyASR (`src/vendor/tinyasr`, WebAssembly). Nothing of it is ever sent, and nobody else sees it.

- **What is needed:** the engine (our own site; `keepSpeechFiles` has public/sw.js keep it once it is used) and, from
  Hugging Face, two helpers every language needs (`HELPER_FILES`: where somebody speaks, which language it is) and a
  file for one or a few languages, about 35 MB each. `speechModels` keeps them: listed (`readModelList`; the list saved,
  asked for again after `LIST_EVERY_MS` and only when somebody looks for a language), downloaded (only by a tap that
  says so), checked against the list's SHA-256, saved like a file's content, encrypted. List and files come from one
  place, so the fingerprint finds damage, not a takeover of that repository. A new format of theirs needs a new
  engine here.
- **Writing one out** (`writeNote` → `speechPool.use` → `writeSound`): the browser decodes the sound (`readSound`), a
  worker (`speechWorker`, the only one that loads the engine) hears the language (`guessLanguage`: the ones `usual` in
  the chat first, short speech could be nearly anything), and writes it with that language's file (`modelFor`), or says
  `Missing`. `toSpeech` makes the text and each word's place and time of it.
- **Kept** (`keepSpeech`): a row per content (`SpeechRow`: `SpeechState`, language, the text packed), not per message,
  so a forwarded one has its text at once and the same bytes share it, also "Remove text". Messages carry it only as
  read (`FileMessage.speech`, never in `toStored`); not saved: only there, and `memorySpeech` its state. It goes with
  the content (`DeleteBlob`), moves with it (`CopySpeech`, see takeAwaited), and is in backups with it.
- **Piece by piece:** a recording is one piece (`piecesOf`), a film one a minute (`openSound`: Mediabunny takes that
  minute's sound out as a small file, the browser decodes it), so its length costs no memory. The minute being played
  comes first (`nextPiece`, `playing`), then on from there: pieces one after another are one text to the engine, whose
  last words come with the next piece or its end (`Begun`, `Run`). Its language is that of the first 10 seconds of
  speech, wherever they are.
- **By the user** (`showText`): asks first (`speech.asked`, DownloadQuestion) while nothing is here; later the bubble
  itself offers a missing language (NoteState). It takes a worker from what goes on by itself. The small language word
  under a text opens LanguagePicker: written again, the old text stays until then.
- **By itself** (`watchSpeech` once per page → `writeOut` → `unwrittenNotes`): from the first download on, newest first,
  while `mayWrite` (the setting, power, the app in sight, no call, nothing being restored). One worker, more only if that is
  faster (`tuneWorkers`, up to `workerLimit`): each takes over 100 MB. What was removed or failed isn't tried again; a
  language that comes later is (`Missing`).
- **Captions** (features/player: `useCaptions`, `Captions`): never by themselves, a film takes minutes. `showCaptions`
  puts them in `speech.captions` (what is on now; the text itself is kept like any other), `showText` writes them as a
  `SpeechTurn.Long`: giving way to whatever a tap asks for, waiting during a call, the text growing on screen
  (`showDraft`, once a second, with the stretches written so far). `hideCaptions` stops it; what there was stays in
  `filmWritings` until the page is closed, to go on from there. `captionsOf` cuts the words into lines by sentences,
  pauses and length.
- **Nothing is loaded for those who don't use it:** `startSpeech` looks at one saved value; the rest is
  `speechFile` / `notesFile` (`onDemand`).
- **The text in the bubble** (`SpokenText`, in `NoteBubble`) is a text like any other (`data-text`: select, copy, Show
  more, menu, double tap, swipe), never editable. Its sound follows it (`useNoteSpeech`): a mouse's click on a word goes
  there, selected words light their part up and move the sound to the first once let go, back when they are let go
  without playing; nothing ever starts playing by itself, and nothing jumps while it plays.
- **A reply to a part** sends the time (`TimePart`: from and to, ms), never the words: each side shows its own words
  for it (`quotedPart`, `saidIn`), or only the time. So a text written again, or in another language, changes no reply.
- **A window about it opens where it was asked for:** the app's page, or the tab the player is in (`NoteRef.tab`,
  `useSpeechWindow`).
- **Search** goes through both, each in a column of its own (`SearchScope`, see core/search).
