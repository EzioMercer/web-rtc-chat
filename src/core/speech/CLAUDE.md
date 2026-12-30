# core/speech

Speech as text on the device, without the store (how it all works together: `.claude/rules/speech.md`). speechModels
(the files, here and to download: readModelList, modelFor, modelContents; fetchSpeechFile, the only fetching here),
speechPool (the workers, each with an engine: createSpeechWorker, speechWorker, WorkerTypes), readSound, writeSound (one
sound from bytes to Speech), guessLanguage and usualLanguages, toSpeech, packSpeech / unpackSpeech (as saved; checked, as
it may come with a backup), wordAt, saidIn, timeOf (from words to time and back), workerLimit, tuneWorkers and deviceFacts
(how many at once), mayWriteOut and watchPower (the battery, only Chromium tells), memorySpeech, config.ts (sizes, waits,
the measured numbers). Tests: `tests/unit/speech`, `tests/devices/spoken` (its rows and the word list), `npm run e2e --
speech` (a made-up engine and Hugging Face) and `speech-model` (the real ones).
