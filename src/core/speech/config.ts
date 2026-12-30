// Where what the speech engine needs comes from: TinyASR's own page on Hugging Face. Asked only when somebody wants a
// voice message's text, or opens its settings after that.
const SPEECH_HOST = 'https://huggingface.co';
const SPEECH_REPO = 'TelegramMessenger/TinyASR';

// What it has: each file's name, size and SHA-256.
export const SPEECH_LIST_URL = `${SPEECH_HOST}/api/models/${SPEECH_REPO}/tree/main/models`;
export const SPEECH_FILES_URL = `${SPEECH_HOST}/${SPEECH_REPO}/resolve/main/models/`;

// The list is asked for again after this long: new languages come every few weeks.
export const LIST_EVERY_MS = 24 * 60 * 60_000;

// A request without an answer for this long is given up. A download is given up only when nothing more comes for as
// long: a model takes minutes on a slow connection.
export const SPEECH_WAIT_MS = 30_000;

// What a file may take at most, as it comes and unpacked: a model is about 35 MB, 40 unpacked.
export const MAX_MODEL_BYTES = 200 * 1024 * 1024;

// What every language needs, besides its own model: what hears where somebody speaks, and what hears which language
// it is.
export const VOICE_FILE = 'silero_vad.onnx.gz';
export const LANGUAGE_FILE = 'tinylid.bin.gz';
export const HELPER_FILES = [VOICE_FILE, LANGUAGE_FILE];

// About how much the first download takes: those two and one language.
export const FIRST_DOWNLOAD_BYTES = 40 * 1024 * 1024;

// A language is in more than one file: the one to download, where the general rule (see modelFor) would pick another.
// English: only this one was made for it, the others know it for the English words in their own languages.
export const PREFERRED: Record<string, string> = { en: 'en-ru-uk' };

// What the engine hears: this many samples a second, one channel.
export const SPEECH_RATE = 16_000;

// A sound goes in this many samples at a time (5 seconds), so writing it out can be stopped between two.
export const SPEECH_STEP = 5 * SPEECH_RATE;

// With less speech than this in it (seconds), a sound says nothing.
export const LEAST_SPEECH = 0.25;

// How much of the speech is listened to for its language (seconds): more doesn't make it surer.
export const LANGUAGE_SECONDS = 30;

// How much less likely a language is than it sounds, when the people of the chat don't usually speak it. Short or
// unclear speech could be nearly any language, so then this decides; clear speech is still taken for what it is.
// Measured with 34 recordings in 4 languages, two of them usual, among all 77: right for all 34 whole ones (flat: 32),
// 33 of 34 with 3 seconds of speech (flat: 32), 28 with 1.5 (flat: 26).
export const UNUSUAL = 0.1;

// A language is usual when it is at least this part of a chat's texts, or of all.
export const USUAL_SHARE = 0.1;

// Models kept ready in one worker, for a chat in two languages.
export const MAX_LOADED = 2;

// Workers with nothing to do are ended after this long: each holds over 100 MB.
export const WORKER_REST_MS = 10_000;

// The most workers at once, by device (see workerLimit).
export const PHONE_WORKERS = 2;
export const COMPUTER_WORKERS = 4;
// A computer with fewer cores than this gets half of them.
export const MANY_CORES = 8;
// With this much memory (GB, as the browser rounds it) or less, only one.
export const LITTLE_MEMORY = 2;

// One more worker is tried once this many sounds were written out, and kept only if all together then write this much
// faster.
export const TRIAL_SOUNDS = 4;
export const WORTH_IT = 1.15;

// Without power, writing out by itself waits below this charge.
export const LOW_BATTERY = 0.2;

// The longest sound the page decodes whole (seconds): the browser holds all of it in memory, about 230 MB an hour.
export const MAX_WHOLE_SECONDS = 60 * 60;
