// The longest search, in characters.
export const MAX_SEARCH = 200;

// How many messages a search shows at first, and how many more each time its end is near.
export const SEARCH_PAGE = 50;

// The most messages a search gives: as many as one read does (MAX_READ_ROWS).
export const MAX_FOUND = 5000;

// What is shown of a longer message: this many characters, from a word at most so many before the first one found.
export const SNIPPET_LENGTH = 160;
export const SNIPPET_BEFORE = 25;

// Messages that aren't saved looked through at once, before the page gets a pause (see nearestOf, searchLoaded).
export const SEARCH_PIECE = 200;

// Saved messages read at once to count their points are more each time, up to so many: nearly always the first few are
// enough. Everything else that is asked of the saved data waits for no more than one such piece (see nearestSaved).
export const MAX_SEARCH_READ = 1000;
export const SEARCH_READ_GROWTH = 4;
// When no more have all the words, all of them are read at once.
export const FEW_FOUND = 200;

// The points of a message found (see pointsOf): each is a mistake, 0 is just what was typed. A step goes from one piece
// typed to the next: a point for each other word between them, as many at most, and more when it goes back (they stand
// the other way round).
export const FAR_POINTS = 9;
export const BACK_POINTS = 10;
// A piece whose last word is only begun by what was typed ("me" in "meat").
export const BEGUN_POINTS = 5;
// A piece that has none of the accents typed ("cafe" for "café"). Typed without them, nothing is missing.
export const UNMARKED_POINTS = 1;

// Messages are put in groups by their points, each group the newest first, so a word more or less doesn't put years
// between them: those without any, then one for each so many points, the last one for all the rest.
export const GROUP_POINTS = 5;
export const LAST_GROUP = 4;
