// While a video plays, its buttons go away once nothing has moved over it, and no key was pressed, for this long (ms).
export const AWAKE_MS = 3000;

// A video that waits for what comes next says so once it has waited this long (ms).
export const WAIT_SHOWN_MS = 400;

// How far an arrow key jumps (seconds), less in a short one: at most this part of it.
export const JUMP_SECONDS = 5;
export const JUMP_PART = 0.1;

// How much a key makes it louder or quieter (of 1).
export const VOLUME_STEP = 0.1;

// How fast it can play.
export const SPEEDS = [0.5, 1, 1.25, 1.5, 2];

// A player narrower than this (px at the usual text size) keeps its volume in its menu, and says only how far it is.
export const NARROW = 270;

// One wider than this has room for its captions' button too, which is in its menu otherwise.
export const WIDE = 360;

// A video drawn narrower or lower than this (px at the usual text size) has room for its play button only: the rest is
// in full screen and in its tab.
export const LEAST_WIDTH = 150;
export const LEAST_HEIGHT = 117;

// The picture of the frame pointed at, above the timeline: at most this big (px), and in full screen.
export const FRAME_BOX = { width: 120, height: 80 };
export const FRAME_BOX_FULL = { width: 240, height: 160 };

// iPhones draw nothing of a video before Play unless its address asks for a moment in it: the very start (seconds).
export const FIRST_MOMENT = 0.001;

// How often an opened tab is looked at while it goes to another page (ms).
export const TAB_LOOK_MS = 50;
