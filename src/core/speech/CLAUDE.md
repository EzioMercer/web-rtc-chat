# core/speech

Speech as text on the device, without the store (how it all works together: `.claude/rules/speech.md`). speechModels
(the files, here and to download: readModelList, modelFor, modelContents; fetchSpeechFile, the only fetching here),
speechPool (the workers, each with an engine: createSpeechWorker, speechWorker, WorkerTypes; whose turn it is:
SpeechTurn), readSound, openSound (a film's, by the minute; loaded by filmSound), nextPiece, writeSound (a sound's
pieces to Speech, also from where it was stopped), captionsOf and captionAt (what a player shows when), guessLanguage and usualLanguages, toSpeech, packSpeech / unpackSpeech (as saved; checked, as
it may come with a backup), begunAt, saidIn, timeOf (from words to time and back), workerLimit, tuneWorkers and deviceFacts
(how many at once), mayWriteOut and watchPower (the battery, only Chromium tells), memorySpeech, config.ts (sizes, waits,
the measured numbers). Tests: `tests/unit/speech`, `speechPool`, `captions`, `tests/devices/spoken` (its rows and the word list), `npm
run e2e -- speech` and `captions` (a made-up engine and Hugging Face) and `speech-model` (the real ones).
