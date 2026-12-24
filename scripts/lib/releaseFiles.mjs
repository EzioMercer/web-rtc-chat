// The files go on (see holdFiles.mjs).
export const releaseFiles = page => page.evaluate(() => {
  const { real, channels } = window.heldFiles;

  Object.defineProperty(RTCDataChannel.prototype, 'bufferedAmount', real);
  channels.forEach(channel => channel.dispatchEvent(new Event('bufferedamountlow')));
});
