// The players whose captions are on, by message (see noteKey): which second of it is played now, so a film's text
// begins there. The one opened last: a film can be open in its message and in its tab.
export const playing = new Map<string, () => number>();
