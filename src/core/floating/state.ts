// The floating window that is open, if one is, and where it can only be a <video>, the one that goes into it. What is
// in them is drawn by features/calls/FloatingCall.
export const floating: { window: Window | null; video: HTMLVideoElement | null } = { window: null, video: null };
