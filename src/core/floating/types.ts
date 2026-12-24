// What a browser can put in a window of its own over all other programs.
export enum FloatKind {
  None,
  // Only a <video>, with the browser's own buttons: Safari, Chrome on Android.
  Video,
  // Anything of ours, buttons too (Document Picture-in-Picture): Chrome, Edge and Firefox 151 on a computer.
  Window,
}

// Not in TypeScript's own list of what browsers have.
export type WindowFloater = {
  requestWindow: (size: { width: number; height: number }) => Promise<Window>;
};
