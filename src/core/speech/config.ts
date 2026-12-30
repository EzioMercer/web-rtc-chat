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

// A video or sound file is written out this many seconds at a time (see openSound): all of a long film's sound would
// take hundreds of MB. Each piece is read from a moment before it, which decoders need to begin well.
export const PIECE_SECONDS = 60;
export const PIECE_LEAD = 0.3;

// A file that can't be read by pieces is decoded whole, if it is at most this big: it is all in memory then.
export const WHOLE_SOUND_BYTES = 20 * 1024 * 1024;

// With this much speech heard (seconds), its language is sure enough for all of it.
export const ENOUGH_SPEECH = 10;

// Captions: at most about two lines of a film's (letters, a Chinese one counting as two), on screen for at most so long
// (ms). A pause as long as this ends one, and it stays a moment after its last word.
export const CAPTION_LETTERS = 72;
export const CAPTION_MS = 7_000;
export const CAPTION_PAUSE_MS = 700;
export const CAPTION_STAY_MS = 1_000;
