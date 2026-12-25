// Voice and video messages. Small on purpose: through the TURN relay every byte is paid for, so with these settings
// 10 MB holds about 25 minutes of voice or 2 minutes of video. Both sound and look like in popular chat apps.

// Voice: Opus is clear at 32 kbps; AAC (used where the browser records MP4) needs a bit more.
export const OPUS_BITRATE = 32_000;
export const AAC_BITRATE = 48_000;

// Round video messages: a square picture this many pixels wide, at this frame rate and bitrate.
export const VIDEO_NOTE_SIZE = 384;
export const VIDEO_NOTE_FPS = 30;
export const VIDEO_NOTE_BITRATE = 600_000;

// Like popular chat apps, a video message is at most a minute long.
export const VIDEO_NOTE_MAX_MS = 60_000;

// Shorter recordings are dropped (the button was let go by accident).
export const MIN_NOTE_MS = 700;

// The recorder hands over what it has recorded this often, so the size is known while recording.
export const RECORDER_SLICE_MS = 1000;

// Through the TURN relay, recording stops this far below the size limit (one more slice still comes).
export const RELAY_STOP_MARGIN = 256 * 1024;

// How often the microphone's loudness is measured, and how many bars a voice message's waveform has.
export const LEVEL_SAMPLE_MS = 50;
export const WAVE_BARS = 40;

// A picture or video chosen is sent without its size if the browser needs longer than this to read it (see
// measureFrame).
export const MEASURE_WAIT_MS = 2000;

// Photos sent smaller (see core/media/smaller): the shorter side is at most this many pixels, so an ordinary photo is
// 1600 × 1200, and a long screenshot stays readable.
export const SMALLER_PHOTO_SIDE = 1200;

// The JPEG quality of a photo sent smaller.
export const SMALLER_PHOTO_QUALITY = 0.8;

// A photo of fewer bytes than this is small already: it is sent as it is.
export const SMALLER_LEAST_BYTES = 200 * 1024;

// A smaller copy must save at least this part of the file, or the file is sent as it is: one made smaller before (here
// or in another app) would only get worse.
export const SMALLER_LEAST_SAVING = 0.2;

// Videos sent smaller: the shorter side is at most this many pixels (1280 × 720 for an ordinary one), at this many bits
// a second for a picture that big (a smaller one gets fewer, by its pixels, but at least SMALLER_VIDEO_LEAST_RATE):
// about 15 MB a minute.
export const SMALLER_VIDEO_SIDE = 720;
export const SMALLER_VIDEO_RATE = 2_000_000;
export const SMALLER_VIDEO_RATE_PX = 1280 * 720;
export const SMALLER_VIDEO_LEAST_RATE = 600_000;

// One filmed at twice as many pictures a second or more keeps every second, third… of them, to be near this many.
export const SMALLER_VIDEO_FPS = 30;

// So many pictures are looked at to know how many there are a second.
export const SMALLER_VIDEO_SAMPLE = 100;

// The sound of a video sent smaller, where it can't go as it is.
export const SMALLER_SOUND_RATE = 128_000;

// A video of fewer bytes than this is small already: it is sent as it is.
export const SMALLER_VIDEO_LEAST_BYTES = 1024 * 1024;

// The biggest canvas drawn on, in pixels: phones limit it.
export const MAX_CANVAS_PX = 4096 * 4096;

// The small picture of a photo or video in a contact's Media (see makeThumb): this many pixels wide, sharp in a grid of
// three on a phone, and its JPEG quality: 15 to 35 KB each.
export const THUMB_SIZE = 320;
export const THUMB_QUALITY = 0.7;

// A video's is how it looks this long after its start (seconds), given up when the browser needs longer than this.
export const THUMB_VIDEO_AT = 1;
export const THUMB_VIDEO_WAIT_MS = 8000;

// Bigger photos and videos get none: all of the file would have to be read into memory for it.
export const THUMB_MAX_BYTES = 100 * 1024 * 1024;
