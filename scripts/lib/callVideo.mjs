// The <video> on the page that shows the other side in the manual connection's call, or with `ours` ourselves (our
// camera): a handle to pass to page.evaluate, of null when there is none to see.
export const callVideo = (page, { ours = false } = {}) => page.evaluateHandle(async (own) => {
  const { sessions, media } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const stream = own ? media.localStream : sessions.get('manual')?.remoteStream;

  return [...document.querySelectorAll('video')].find(v => stream && v.srcObject === stream && v.offsetWidth) ?? null;
}, ours);
