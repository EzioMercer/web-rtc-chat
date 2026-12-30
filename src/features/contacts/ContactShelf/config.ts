// The next page of a list, either way, is read once the end of what is drawn is this near the screen (px).
export const SHELF_AHEAD = 600;

// When a page is read, what is drawn farther from the screen than this (px) is let go of at the other end, so a list
// gone through for years draws no more than one just opened. Well over SHELF_AHEAD, or what is let go of would be read
// again at once.
export const SHELF_KEPT = 3000;
