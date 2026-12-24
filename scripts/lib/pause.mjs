// Waits a set time. Only where something must NOT happen meanwhile: what does happen is waited for (waitFor.mjs).
export const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
