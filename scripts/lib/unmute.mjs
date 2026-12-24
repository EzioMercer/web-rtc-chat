// What this page sends arrives again (see mute.mjs).
export const unmute = page => page.evaluate(async () => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');

  sessions.get('manual').channel.send = window.realSend;
});
