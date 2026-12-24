// The files this page sends from now on stand still after their first bytes, as over a connection that takes no more
// for the moment, until releaseFiles: however fast the machine is, they are still on their way.
export const holdFiles = page => page.evaluate(() => {
  const real = Object.getOwnPropertyDescriptor(RTCDataChannel.prototype, 'bufferedAmount');
  const begun = new Set();

  window.heldFiles = { real, channels: begun };
  // The app asks for this before each piece it sends (see core/webrtc/sendFile.ts).
  Object.defineProperty(RTCDataChannel.prototype, 'bufferedAmount', {
    configurable: true,
    get() {
      if (begun.has(this)) {
        return Infinity;
      }

      begun.add(this);

      return real.get.call(this);
    },
  });
});
