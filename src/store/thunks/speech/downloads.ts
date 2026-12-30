export type Download = { done: Promise<void>; stop: () => void };

// The speech engine's files coming now, by name.
export const downloads = new Map<string, Download>();
