// What this page sends stops reaching the other side: the open channel takes it and drops it, until unmute.
export const mute = page => page.evaluate(async () => {
  const { sessions } = await import('/web-rtc-chat/src/core/webrtc/state.ts');
  const { channel } = sessions.get('manual');

  window.realSend = channel.send.bind(channel);
  channel.send = () => undefined;
});
