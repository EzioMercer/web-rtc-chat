// Called after each check that gave the world's time (see checkTime): what the rest of the app does then (see
// startTime).
export const clockListeners = new Set<() => void>();
