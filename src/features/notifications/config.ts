// Messages that come together (a contact who was away) are told together: waited for this long after the first (ms).
export const GATHER_MS = 400;

// A message's beginning is enough in a notification: the rest is in the chat.
export const MAX_WORDS_CHARS = 120;

// Many messages one after another don't sound each on its own: at least this long between two sounds (ms).
export const CHIME_EVERY_MS = 3000;

// How long our banner stays (ms), again from the start when another message comes, and longer while it is pointed at or
// has the focus. It takes nothing with it: the messages stay unread in their chat.
export const BANNER_MS = 5000;

// How long it takes to slide away (ms), as --motion-slow.
export const BANNER_LEAVE_MS = 250;

// A finger moved this far (px) decides whether it swipes the banner away...
export const SWIPE_DECIDE_PX = 8;

// ...and let go past this far (px), it goes; before that it slides back.
export const SWIPE_AWAY_PX = 48;
